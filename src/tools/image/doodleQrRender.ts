/**
 * Lightweight pure SVG & Canvas Path2D renderer for QArt Doodle QR compositions.
 * Kept separate from `doodleQrEngine.ts` so the main UI bundle never pulls in
 * the Noto Emoji glyph table (which stays strictly inside the Web Worker).
 */

export interface DoodleSvgPath {
  d: string
  transform?: string
  fillRule?: 'evenodd'
  paper?: boolean
  text?: boolean
  strokeWidth?: number
}

export interface DoodleQrArt {
  size: number
  version: number
  mask: number
  risk: number
  paths: DoodleSvgPath[]
}

export interface DoodleGenerateInput {
  payload: string
  text: string
  seed: number
}

export interface DoodleGenerateResult {
  art: DoodleQrArt | null
  error: 'too-long' | 'crowded' | null
}

function sanitizeColor(hex: string, fallback: string): string {
  const t = hex.trim()
  return /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(t) ? t : fallback
}

export function buildDoodleQrSvg(
  art: DoodleQrArt,
  fgColor: string,
  bgColor: string,
  pixelSize = 1600,
  textColor?: string | null,
): string {
  const fg = sanitizeColor(fgColor, '#18171c')
  const bg = sanitizeColor(bgColor, '#ffffff')
  const textInk = textColor ? sanitizeColor(textColor, fg) : fg
  const pad = 2.5
  const vb = `${-pad} ${-pad} ${art.size + pad * 2} ${art.size + pad * 2}`
  const body = art.paths
    .map((p) => {
      if (p.strokeWidth !== undefined) {
        return `<path d="${p.d}" fill="none" stroke="${textInk}" stroke-width="${p.strokeWidth.toFixed(2)}" stroke-linecap="round" stroke-linejoin="round"/>`
      }
      const tr = p.transform ? ` transform="${p.transform}"` : ''
      const fr = p.fillRule === 'evenodd' ? ' fill-rule="evenodd"' : ''
      const fill = p.paper ? bg : p.text ? textInk : fg
      return `<path d="${p.d}" fill="${fill}"${fr}${tr}/>`
    })
    .join('')

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="${pixelSize}" height="${pixelSize}"><rect x="${-pad}" y="${-pad}" width="100%" height="100%" fill="${bg}"/>${body}</svg>`
}

export function applySvgTransform(ctx: CanvasRenderingContext2D, transform: string) {
  const re = /([a-z]+)\(([^)]+)\)/gi
  let m: RegExpExecArray | null
  while ((m = re.exec(transform)) !== null) {
    const fn = m[1].toLowerCase()
    const vals = m[2]
      .trim()
      .split(/[\s,]+/)
      .map(Number)
    if (fn === 'translate') {
      ctx.translate(vals[0] || 0, vals[1] || 0)
    } else if (fn === 'rotate') {
      ctx.rotate(((vals[0] || 0) * Math.PI) / 180)
    } else if (fn === 'scale') {
      ctx.scale(vals[0] ?? 1, vals[1] ?? vals[0] ?? 1)
    }
  }
}

export function renderDoodleQrArtToCanvas(
  canvas: HTMLCanvasElement,
  art: DoodleQrArt,
  pixelSize: number,
  fgColor: string,
  bgColor: string,
  textColor?: string | null,
): void {
  const safePx = Math.max(256, Math.min(2048, Math.round(pixelSize)))
  const fg = sanitizeColor(fgColor, '#18171c')
  const bg = sanitizeColor(bgColor, '#ffffff')
  const textInk = textColor ? sanitizeColor(textColor, fg) : fg
  const pad = 2.5
  const totalUnits = art.size + pad * 2
  const unitPx = safePx / totalUnits

  canvas.width = safePx
  canvas.height = safePx
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return

  ctx.fillStyle = bg
  ctx.fillRect(0, 0, safePx, safePx)

  ctx.save()
  ctx.scale(unitPx, unitPx)
  ctx.translate(pad, pad)

  for (const p of art.paths) {
    const path2d = new Path2D(p.d)
    ctx.save()
    if (p.transform) applySvgTransform(ctx, p.transform)
    if (p.strokeWidth !== undefined) {
      ctx.strokeStyle = textInk
      ctx.lineWidth = p.strokeWidth
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.stroke(path2d)
    } else {
      ctx.fillStyle = p.paper ? bg : p.text ? textInk : fg
      if (p.fillRule === 'evenodd') {
        ctx.fill(path2d, 'evenodd')
      } else {
        ctx.fill(path2d)
      }
    }
    ctx.restore()
  }

  ctx.restore()
}
