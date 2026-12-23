import { getCharCellWidth, getLineCellWidth, splitGraphemes } from './asciiRenderer'

export type FrameStyleId =
  | 'none'
  | 'double'
  | 'rounded'
  | 'single'
  | 'heavy'
  | 'ascii'
  | 'star'
  | 'rails'

export type MascotId = 'none' | 'cat' | 'duck' | 'bot' | 'wave'

export type AsciiPaletteId =
  | 'cyber-neon'
  | 'sunset-vapor'
  | 'matrix-hacker'
  | 'ocean-aurora'
  | 'ukiyo-vermilion'
  | 'amber-crt'
  | 'mono-ink'
  | 'custom'

export type GradientDirection = 'horizontal' | 'vertical' | 'diagonal'

export type CommentLangId = 'js-block' | 'js-line' | 'hash' | 'html' | 'sql'
export type AnsiShellId = 'bash' | 'node' | 'python'
export type AnimationMode = 'static' | 'typewriter' | 'neon-wave' | 'matrix-decode' | 'glitch'

export interface PalettePreset {
  id: AsciiPaletteId
  stops: string[]
  bg: string
  glow: string
  isLight?: boolean
}

export const PALETTE_PRESETS: Record<Exclude<AsciiPaletteId, 'custom'>, PalettePreset> = {
  'cyber-neon': {
    id: 'cyber-neon',
    stops: ['#00f5d4', '#6366f1', '#ff2a85'],
    bg: '#090d16',
    glow: 'rgba(0, 245, 212, 0.35)',
  },
  'sunset-vapor': {
    id: 'sunset-vapor',
    stops: ['#fde047', '#fb7185', '#c084fc'],
    bg: '#130b1a',
    glow: 'rgba(251, 113, 133, 0.35)',
  },
  'matrix-hacker': {
    id: 'matrix-hacker',
    stops: ['#dcfce7', '#4ade80', '#16a34a'],
    bg: '#040d07',
    glow: 'rgba(74, 222, 128, 0.38)',
  },
  'ocean-aurora': {
    id: 'ocean-aurora',
    stops: ['#38bdf8', '#818cf8', '#e879f9'],
    bg: '#07111e',
    glow: 'rgba(56, 189, 248, 0.35)',
  },
  'ukiyo-vermilion': {
    id: 'ukiyo-vermilion',
    stops: ['#fbbf24', '#ef4444', '#60a5fa'],
    bg: '#16110f',
    glow: 'rgba(239, 68, 68, 0.32)',
  },
  'amber-crt': {
    id: 'amber-crt',
    stops: ['#fef08a', '#f59e0b', '#ea580c'],
    bg: '#120c05',
    glow: 'rgba(245, 158, 11, 0.38)',
  },
  'mono-ink': {
    id: 'mono-ink',
    stops: ['#18181b', '#3f3f46'],
    bg: '#f7f5ee',
    glow: 'rgba(24, 24, 27, 0.08)',
    isLight: true,
  },
}

interface FrameChars {
  tl: string
  tr: string
  bl: string
  br: string
  h: string
  v: string
  sepL: string
  sepR: string
  sepH: string
}

const FRAME_TABLE: Record<Exclude<FrameStyleId, 'none' | 'rails'>, FrameChars> = {
  double: { tl: '╔', tr: '╗', bl: '╚', br: '╝', h: '═', v: '║', sepL: '╠', sepR: '╣', sepH: '═' },
  rounded: { tl: '╭', tr: '╮', bl: '╰', br: '╯', h: '─', v: '│', sepL: '├', sepR: '┤', sepH: '─' },
  single: { tl: '┌', tr: '┐', bl: '└', br: '┘', h: '─', v: '│', sepL: '├', sepR: '┤', sepH: '─' },
  heavy: { tl: '┏', tr: '┓', bl: '┗', br: '┛', h: '━', v: '┃', sepL: '┣', sepR: '┫', sepH: '━' },
  ascii: { tl: '+', tr: '+', bl: '+', br: '+', h: '-', v: '|', sepL: '+', sepR: '+', sepH: '-' },
  star: { tl: '✦', tr: '✦', bl: '✦', br: '✦', h: '═', v: '║', sepL: '╟', sepR: '╢', sepH: '─' },
}

const MASCOTS: Record<Exclude<MascotId, 'none'>, string[]> = {
  cat: [
    '      \\',
    '       \\  /\\_/\\',
    '         ( o.o )',
    '          > ^ <',
  ],
  duck: [
    '      \\',
    '       \\   __',
    '         <(o )___',
    '          ( ._> /',
    "           `---'",
  ],
  bot: [
    '      \\',
    '       \\  [o_o]',
    '         /|___|\\\\',
    '          d   b',
  ],
  wave: [
    '   ～ ≋≋≋ ～  [印]',
  ],
}

function padLineToCellWidth(line: string, targetWidth: number, center = false): string {
  const cur = getLineCellWidth(line)
  const diff = Math.max(0, targetWidth - cur)
  if (diff === 0) return line
  if (!center) return line + ' '.repeat(diff)
  const left = Math.floor(diff / 2)
  const right = diff - left
  return ' '.repeat(left) + line + ' '.repeat(right)
}

/**
 * Wraps rendered ASCII art lines with an optional frame, subtitle footer, and mascot.
 */
export function composeBannerLines(options: {
  artLines: string[]
  frame: FrameStyleId
  subtitle: string
  mascot: MascotId
  padX?: number
}): string[] {
  const { artLines, frame, subtitle, mascot, padX = 2 } = options
  const cleanSub = subtitle.trim()
  const artWidth = artLines.reduce((m, l) => Math.max(m, getLineCellWidth(l)), 0)
  const subWidth = cleanSub ? getLineCellWidth(cleanSub) : 0
  const innerWidth = Math.max(artWidth, subWidth, 8)
  const paddedInner = innerWidth + padX * 2
  const artLeftShift = Math.floor((innerWidth - artWidth) / 2)

  const placeArtRow = (line: string): string => {
    const cur = getLineCellWidth(line)
    const right = Math.max(0, innerWidth - artLeftShift - cur)
    return ' '.repeat(artLeftShift) + line + ' '.repeat(right)
  }

  let result: string[] = []

  if (frame === 'none') {
    result = artLines.map((l) => placeArtRow(l).replace(/[ \t]+$/, ''))
    if (cleanSub) {
      result.push('')
      result.push(padLineToCellWidth(cleanSub, innerWidth, true).replace(/[ \t]+$/, ''))
    }
  } else if (frame === 'rails') {
    const rail = '═'.repeat(paddedInner)
    const padStr = ' '.repeat(padX)
    result.push(rail)
    for (const l of artLines) {
      result.push(padStr + placeArtRow(l))
    }
    if (cleanSub) {
      result.push('─'.repeat(paddedInner))
      result.push(padStr + padLineToCellWidth(cleanSub, innerWidth, true))
    }
    result.push(rail)
  } else {
    const fc = FRAME_TABLE[frame]
    const padStr = ' '.repeat(padX)
    result.push(fc.tl + fc.h.repeat(paddedInner) + fc.tr)
    for (const l of artLines) {
      result.push(fc.v + padStr + placeArtRow(l) + padStr + fc.v)
    }
    if (cleanSub) {
      result.push(fc.sepL + fc.sepH.repeat(paddedInner) + fc.sepR)
      result.push(fc.v + padStr + padLineToCellWidth(cleanSub, innerWidth, true) + padStr + fc.v)
    }
    result.push(fc.bl + fc.h.repeat(paddedInner) + fc.br)
  }

  if (mascot !== 'none') {
    result.push(...MASCOTS[mascot])
  }

  return result
}

export function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim()
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6)
  const n = Number.parseInt(full, 16)
  if (Number.isNaN(n)) return [255, 255, 255]
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

export function resolvePalette(
  paletteId: AsciiPaletteId,
  customStart: string,
  customEnd: string,
): PalettePreset {
  if (paletteId === 'custom') {
    return {
      id: 'custom',
      stops: [customStart || '#00f5d4', customEnd || '#ff2a85'],
      bg: '#0b0e14',
      glow: 'rgba(129, 140, 248, 0.35)',
    }
  }
  return PALETTE_PRESETS[paletteId]
}

export function sampleGradientRgb(stops: string[], tRaw: number): [number, number, number] {
  const t = Math.max(0, Math.min(1, tRaw))
  if (stops.length === 0) return [255, 255, 255]
  if (stops.length === 1) return hexToRgb(stops[0])

  const scaled = t * (stops.length - 1)
  const idx = Math.min(stops.length - 2, Math.floor(scaled))
  const localT = scaled - idx
  const c0 = hexToRgb(stops[idx])
  const c1 = hexToRgb(stops[idx + 1])
  return [
    Math.round(c0[0] + (c1[0] - c0[0]) * localT),
    Math.round(c0[1] + (c1[1] - c0[1]) * localT),
    Math.round(c0[2] + (c1[2] - c0[2]) * localT),
  ]
}

export function computeGradientT(
  row: number,
  rows: number,
  col: number,
  cols: number,
  direction: GradientDirection,
  phaseShift = 0,
): number {
  const u = cols <= 1 ? 0 : col / (cols - 1)
  const v = rows <= 1 ? 0 : row / (rows - 1)
  let raw = u
  if (direction === 'vertical') raw = v
  else if (direction === 'diagonal') raw = u * 0.68 + v * 0.32
  if (phaseShift !== 0) {
    const shifted = (raw + phaseShift) % 1
    // Mirror wave so looping animation is seamless without hard jump
    return shifted < 0.5 ? shifted * 2 : (1 - shifted) * 2
  }
  return raw
}

/**
 * Wraps ASCII art lines as a source code comment block.
 */
export function formatAsCodeComment(lines: string[], lang: CommentLangId): string {
  switch (lang) {
    case 'js-block':
      return ['/*', ...lines.map((l) => ` * ${l.replace(/\*\//g, '*\\/')}`), ' */'].join('\n')
    case 'js-line':
      return lines.map((l) => `// ${l}`).join('\n')
    case 'hash':
      return lines.map((l) => `# ${l}`).join('\n')
    case 'html':
      return ['<!--', ...lines.map((l) => l.replace(/--(!?)>/g, '--$1 >')), '-->'].join('\n')
    case 'sql':
      return lines.map((l) => `-- ${l}`).join('\n')
    default:
      return lines.join('\n')
  }
}

/**
 * Generates runnable 24-bit TrueColor ANSI terminal snippet for Bash, Node.js, or Python.
 */
export function formatAsAnsiSnippet(options: {
  lines: string[]
  stops: string[]
  direction: GradientDirection
  shell: AnsiShellId
}): string {
  const { lines, stops, direction, shell } = options
  const rows = Math.max(1, lines.length)
  const maxCols = Math.max(1, ...lines.map((l) => getLineCellWidth(l)))

  const esc = shell === 'bash' ? '\\033' : '\\x1b'
  const escapeGrapheme = (g: string): string => {
    if (shell === 'bash') {
      return g
        .replace(/\\/g, '\\\\')
        .replace(/'/g, "'\\''")
        .replace(/%/g, '%%')
        .replace(/\r/g, '\\r')
        .replace(/\n/g, '\\n')
    }
    return g
      .replace(/\\/g, '\\\\')
      .replace(/"/g, '\\"')
      .replace(/\r/g, '\\r')
      .replace(/\n/g, '\\n')
  }

  const encodedLines = lines.map((line, r) => {
    const graphemes = splitGraphemes(line)
    let out = ''
    let col = 0
    let lastColorKey = ''

    for (const g of graphemes) {
      const w = getCharCellWidth(g)
      if (g.trim() === '') {
        out += escapeGrapheme(g)
      } else {
        const t = computeGradientT(r, rows, col, maxCols, direction)
        const [cr, cg, cb] = sampleGradientRgb(stops, t)
        // Quantize slightly to shrink output size while staying smooth
        const qr = (cr >> 2) << 2
        const qg = (cg >> 2) << 2
        const qb = (cb >> 2) << 2
        const key = `${qr};${qg};${qb}`
        if (key !== lastColorKey) {
          out += `${esc}[38;2;${key}m`
          lastColorKey = key
        }
        out += escapeGrapheme(g)
      }
      col += Math.max(1, w)
    }
    if (lastColorKey) out += `${esc}[0m`
    return out
  })

  if (shell === 'bash') {
    const body = encodedLines.join('\\n')
    return `printf '${body}\\n'`
  }

  if (shell === 'node') {
    const jsLines = encodedLines.map((l) => `  "${l}"`)
    return `console.log([\n${jsLines.join(',\n')}\n].join("\\n"));`
  }

  // Python
  const pyLines = encodedLines.map((l) => `    "${l}"`)
  return `print("\\n".join([\n${pyLines.join(',\n')}\n]))`
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/**
 * Generates a self-contained crisp SVG banner card (ideal for GitHub READMEs!).
 */
export function formatAsSvgCard(options: {
  lines: string[]
  palette: PalettePreset
  direction: GradientDirection
  chrome: boolean
  title: string
}): string {
  const { lines, palette, direction, chrome, title } = options
  const fontSize = 15
  const charW = 9.2
  const lineH = 19.5
  const padX = 28
  const padTop = chrome ? 54 : 26
  const padBottom = 26

  const rows = Math.max(1, lines.length)
  const maxCols = Math.max(12, ...lines.map((l) => getLineCellWidth(l)))
  const width = Math.ceil(maxCols * charW + padX * 2)
  const height = Math.ceil(rows * lineH + padTop + padBottom)

  const textEls = lines
    .map((line, r) => {
      const y = padTop + r * lineH + fontSize
      const graphemes = splitGraphemes(line)
      let col = 0
      const tspans: string[] = []
      let runColor = ''
      let runBuf = ''

      const flush = () => {
        if (!runBuf) return
        tspans.push(`<tspan fill="${runColor}">${escapeXml(runBuf)}</tspan>`)
        runBuf = ''
      }

      for (const g of graphemes) {
        const w = getCharCellWidth(g)
        const t = computeGradientT(r, rows, col, maxCols, direction)
        const [cr, cg, cb] = sampleGradientRgb(palette.stops, t)
        const color = `rgb(${cr},${cg},${cb})`
        if (color !== runColor) {
          flush()
          runColor = color
        }
        runBuf += g
        col += Math.max(1, w)
      }
      flush()
      return `  <text x="${padX}" y="${y.toFixed(1)}" xml:space="preserve">${tspans.join('')}</text>`
    })
    .join('\n')

  const chromeMarkup = chrome
    ? [
        `  <rect x="0" y="0" width="${width}" height="34" fill="${palette.isLight ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.05)'}"/>`,
        `  <circle cx="18" cy="17" r="5" fill="#ff5f56"/>`,
        `  <circle cx="34" cy="17" r="5" fill="#ffbd2e"/>`,
        `  <circle cx="50" cy="17" r="5" fill="#27c93f"/>`,
        `  <text x="${(width / 2).toFixed(1)}" y="21" text-anchor="middle" font-size="11" fill="${palette.isLight ? '#52525b' : '#94a3b8'}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">${escapeXml(title || 'panetool — ascii-banner')}</text>`,
      ].join('\n')
    : ''

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
    `  <rect width="100%" height="100%" rx="12" fill="${palette.bg}"/>`,
    chromeMarkup,
    `  <g font-family="ui-monospace, 'JetBrains Mono', SFMono-Regular, Menlo, Consolas, monospace" font-size="${fontSize}" font-weight="600">`,
    textEls,
    `  </g>`,
    `</svg>`,
  ]
    .filter(Boolean)
    .join('\n')
}

const DECODE_GLYPHS = '01#@%$*+=-/:<>[]{}'

/**
 * Computes animated line text and per-cell visual transform for a given progress (0..1).
 */
export function computeAnimatedLines(
  lines: string[],
  animation: AnimationMode,
  progress: number,
  frameIndex: number,
): { lines: string[]; phaseShift: number; glitchOffset: number[] } {
  if (animation === 'static') {
    return { lines, phaseShift: 0, glitchOffset: [] }
  }

  const maxCols = Math.max(1, ...lines.map((l) => getLineCellWidth(l)))

  if (animation === 'neon-wave') {
    return { lines, phaseShift: progress, glitchOffset: [] }
  }

  if (animation === 'typewriter') {
    // Reveal smoothly up to 78% of cycle, hold full art during last 22%
    const revealRatio = Math.min(1, progress / 0.78)
    const visibleCols = Math.ceil(revealRatio * maxCols)
    const out = lines.map((line) => {
      const graphemes = splitGraphemes(line)
      let col = 0
      let res = ''
      for (const g of graphemes) {
        const w = Math.max(1, getCharCellWidth(g))
        if (col < visibleCols) {
          res += g
        } else if (col === visibleCols && revealRatio < 1 && g.trim() !== '') {
          res += '▌'
        } else {
          res += ' '.repeat(w)
        }
        col += w
      }
      return res
    })
    return { lines: out, phaseShift: 0, glitchOffset: [] }
  }

  if (animation === 'matrix-decode') {
    // Progressive left-to-right lock-in with brief hold at end
    const lockRatio = Math.min(1.15, progress / 0.72)
    const out = lines.map((line, r) => {
      const graphemes = splitGraphemes(line)
      let col = 0
      let res = ''
      for (const g of graphemes) {
        const w = Math.max(1, getCharCellWidth(g))
        const cellThreshold = col / maxCols
        if (g.trim() === '' || lockRatio >= cellThreshold + 0.14) {
          res += g
        } else if (lockRatio >= cellThreshold - 0.18) {
          const h = Math.abs(((r + 1) * 31 + (col + 1) * 17 + frameIndex * 13) % DECODE_GLYPHS.length)
          res += w >= 2 ? DECODE_GLYPHS[h] + ' ' : DECODE_GLYPHS[h]
        } else {
          res += ' '.repeat(w)
        }
        col += w
      }
      return res
    })
    return { lines: out, phaseShift: progress * 0.4, glitchOffset: [] }
  }

  // Glitch
  const glitchOffset = lines.map((_, r) => {
    const hash = Math.sin((r + 1) * 12.9898 + frameIndex * 78.233) * 43758.5453
    const frac = hash - Math.floor(hash)
    if (frac > 0.86) return (frac > 0.93 ? 1 : -1) * Math.round((frac - 0.85) * 45)
    return 0
  })

  const out = lines.map((line, r) => {
    if (glitchOffset[r] === 0) return line
    const graphemes = splitGraphemes(line)
    return graphemes
      .map((g, idx) => {
        if (g.trim() === '') return g
        const h = (r * 19 + idx * 37 + frameIndex * 29) % 17
        if (h === 0) {
          const w = getCharCellWidth(g)
          const tok = DECODE_GLYPHS[(idx + frameIndex) % DECODE_GLYPHS.length]
          return w >= 2 ? tok + ' ' : tok
        }
        return g
      })
      .join('')
  })
  return { lines: out, phaseShift: (progress * 0.6) % 1, glitchOffset }
}

/**
 * Renders an ASCII banner frame onto an HTMLCanvasElement (used for Retina PNG & Animated GIF export).
 */
export function renderBannerToCanvas(options: {
  lines: string[]
  palette: PalettePreset
  direction: GradientDirection
  chrome: boolean
  crtScanlines: boolean
  title: string
  phaseShift?: number
  glitchOffset?: number[]
  pixelRatio?: number
}): HTMLCanvasElement {
  const {
    lines,
    palette,
    direction,
    chrome,
    crtScanlines,
    title,
    phaseShift = 0,
    glitchOffset = [],
    pixelRatio = 2,
  } = options

  const fontSize = 15
  const lineH = 20
  const padX = 28
  const padTop = chrome ? 56 : 26
  const padBottom = 26
  const rows = Math.max(1, lines.length)
  const maxCols = Math.max(14, ...lines.map((l) => getLineCellWidth(l)))

  const probe = document.createElement('canvas').getContext('2d')
  const monoFont = `600 ${fontSize}px "JetBrains Mono", "SFMono-Regular", Menlo, Consolas, monospace`
  let cellW = 9.2
  if (probe) {
    probe.font = monoFont
    cellW = Math.max(8.5, probe.measureText('M').width)
  }

  const logicalW = Math.ceil(maxCols * cellW + padX * 2)
  const logicalH = Math.ceil(rows * lineH + padTop + padBottom)

  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil(logicalW * pixelRatio)
  canvas.height = Math.ceil(logicalH * pixelRatio)
  const ctx = canvas.getContext('2d')
  if (!ctx) return canvas

  ctx.scale(pixelRatio, pixelRatio)

  // Background
  ctx.fillStyle = palette.bg
  ctx.fillRect(0, 0, logicalW, logicalH)

  // Optional macOS Terminal Window Chrome
  if (chrome) {
    ctx.fillStyle = palette.isLight ? 'rgba(0,0,0,0.045)' : 'rgba(255,255,255,0.05)'
    ctx.fillRect(0, 0, logicalW, 34)
    ctx.fillStyle = palette.isLight ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.08)'
    ctx.fillRect(0, 34, logicalW, 1)

    const dots = ['#ff5f56', '#ffbd2e', '#27c93f']
    dots.forEach((c, i) => {
      ctx.beginPath()
      ctx.fillStyle = c
      ctx.arc(18 + i * 16, 17, 5, 0, Math.PI * 2)
      ctx.fill()
    })

    ctx.font = `500 11px "JetBrains Mono", "SFMono-Regular", Menlo, monospace`
    ctx.fillStyle = palette.isLight ? '#52525b' : '#94a3b8'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(title || 'panetool — ascii-banner', logicalW / 2, 17)
  }

  // Draw ASCII art characters with per-cell gradient
  ctx.font = monoFont
  ctx.textAlign = 'left'
  ctx.textBaseline = 'top'

  for (let r = 0; r < lines.length; r++) {
    const y = padTop + r * lineH
    const gx = glitchOffset[r] ?? 0
    const graphemes = splitGraphemes(lines[r])
    let col = 0

    for (const g of graphemes) {
      const w = Math.max(1, getCharCellWidth(g))
      if (g.trim() !== '') {
        const x = padX + col * cellW + gx
        const t = computeGradientT(r, rows, col, maxCols, direction, phaseShift)
        const [cr, cg, cb] = sampleGradientRgb(palette.stops, t)

        // Subtle chromatic aberration on glitched lines
        if (gx !== 0 && !palette.isLight) {
          ctx.fillStyle = 'rgba(0, 245, 212, 0.55)'
          ctx.fillText(g, x - 2, y)
          ctx.fillStyle = 'rgba(255, 42, 133, 0.55)'
          ctx.fillText(g, x + 2, y)
        }

        if (!palette.isLight) {
          ctx.shadowColor = palette.glow
          ctx.shadowBlur = 7
        } else {
          ctx.shadowBlur = 0
        }

        ctx.fillStyle = `rgb(${cr},${cg},${cb})`
        ctx.fillText(g, x, y)
      }
      col += w
    }
  }
  ctx.shadowBlur = 0

  // Optional CRT scanline overlay
  if (crtScanlines) {
    ctx.fillStyle = palette.isLight ? 'rgba(0,0,0,0.035)' : 'rgba(0,0,0,0.22)'
    for (let sy = chrome ? 36 : 0; sy < logicalH; sy += 3) {
      ctx.fillRect(0, sy, logicalW, 1)
    }
  }

  return canvas
}

/**
 * Encodes the active terminal animation into a loopable local GIF via gifenc.
 */
export async function exportAsciiAnimatedGif(options: {
  lines: string[]
  palette: PalettePreset
  direction: GradientDirection
  animation: AnimationMode
  chrome: boolean
  crtScanlines: boolean
  title: string
  onProgress?: (p: number) => void
}): Promise<Blob> {
  const {
    lines,
    palette,
    direction,
    animation,
    chrome,
    crtScanlines,
    title,
    onProgress,
  } = options

  const effectiveAnim: AnimationMode = animation === 'static' ? 'neon-wave' : animation
  const frameCount = effectiveAnim === 'glitch' ? 18 : 24
  const delayMs = effectiveAnim === 'glitch' ? 95 : 85

  const gifencMod = await import('gifenc')
  const gifenc = (gifencMod as unknown as { default?: typeof gifencMod }).default ?? gifencMod
  const { GIFEncoder, applyPalette, quantize } = gifenc
  const gif = GIFEncoder()

  for (let i = 0; i < frameCount; i++) {
    const progress = i / frameCount
    const { lines: animLines, phaseShift, glitchOffset } = computeAnimatedLines(
      lines,
      effectiveAnim,
      progress,
      i,
    )
    const frameCanvas = renderBannerToCanvas({
      lines: animLines,
      palette,
      direction,
      chrome,
      crtScanlines,
      title,
      phaseShift,
      glitchOffset,
      pixelRatio: 1.5,
    })
    const ctx = frameCanvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) throw new Error('Canvas 2D context unavailable')
    const { data } = ctx.getImageData(0, 0, frameCanvas.width, frameCanvas.height)
    const paletteTable = quantize(data, 64, { format: 'rgb444' })
    const indexed = applyPalette(data, paletteTable, 'rgb444')
    gif.writeFrame(indexed, frameCanvas.width, frameCanvas.height, {
      palette: paletteTable,
      delay: delayMs,
      repeat: i === 0 ? 0 : undefined,
    })

    onProgress?.((i + 1) / frameCount)
    if (i % 3 === 0) {
      await new Promise((r) => window.setTimeout(r, 0))
    }
  }

  gif.finish()
  return new Blob([new Uint8Array(gif.bytesView())], { type: 'image/gif' })
}
