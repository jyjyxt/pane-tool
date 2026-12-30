/**
 * Monochrome hand-drawn ink doodle library for Cursed QR Lab (Mode 2).
 *
 * Two tiers:
 *  1. LARGE_INK_DOODLES (26 rich monochrome line-art / ink illustrations for 2.5x..5.5x pockets)
 *  2. MICRO_SILHOUETTE_DOODLES (20 solid-center 1x1 black silhouettes that replace ALL plain dots)
 *
 * All drawing helpers operate in normalized local space [-1, 1] x [-1, 1] and use only
 * `fg` (ink) and `bg` (paper) with smooth rounded caps/joins for a crisp hand-inked look.
 */

export interface LargeInkDoodle {
  id: string
  /** Preferred width / height aspect ratio */
  aspect: number
  /** Minimum & maximum footprint in QR modules */
  minSize: number
  maxSize: number
  draw: (ctx: CanvasRenderingContext2D, fg: string, bg: string) => void
}

export interface MicroSilhouetteDoodle {
  id: string
  /**
   * Draws a 1x1 black silhouette centered at (0, 0) in [-0.5, 0.5] x [-0.5, 0.5].
   * Guaranteed solid dark over the central core [-0.24, 0.24]^2 so QR scanners
   * always sample a crisp dark bit while keeping adjacent cell centers untouched.
   */
  draw: (ctx: CanvasRenderingContext2D, fg: string, bg: string) => void
}

function setupStroke(ctx: CanvasRenderingContext2D, fg: string, width = 0.11) {
  ctx.strokeStyle = fg
  ctx.fillStyle = fg
  ctx.lineWidth = width
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
}

function roundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const rr = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2)
  ctx.beginPath()
  ctx.moveTo(x + rr, y)
  ctx.lineTo(x + w - rr, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr)
  ctx.lineTo(x + w, y + h - rr)
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h)
  ctx.lineTo(x + rr, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr)
  ctx.lineTo(x, y + rr)
  ctx.quadraticCurveTo(x, y, x + rr, y)
  ctx.closePath()
}

/* ============================================================================
 * TIER 1: 26 HAND-DRAWN MONOCHROME INK ILLUSTRATIONS ([-1, 1] x [-1, 1])
 * ========================================================================== */

export const LARGE_INK_DOODLES: readonly LargeInkDoodle[] = [
  {
    id: 'popcorn',
    aspect: 0.86,
    minSize: 3.5,
    maxSize: 5.8,
    draw(ctx, fg, bg) {
      setupStroke(ctx, fg, 0.1)
      // Fluffy popcorn cloud top
      const puffs: ReadonlyArray<readonly [number, number, number]> = [
        [-0.54, -0.36, 0.25],
        [-0.24, -0.58, 0.28],
        [0.12, -0.62, 0.29],
        [0.46, -0.44, 0.26],
        [-0.04, -0.34, 0.26],
        [0.32, -0.26, 0.24],
        [-0.36, -0.2, 0.24],
      ]
      ctx.fillStyle = bg
      ctx.beginPath()
      for (const [px, py, pr] of puffs) {
        ctx.moveTo(px + pr, py)
        ctx.arc(px, py, pr, 0, Math.PI * 2)
      }
      ctx.fill()
      for (const [px, py, pr] of puffs) {
        ctx.beginPath()
        ctx.arc(px, py, pr, 0, Math.PI * 2)
        ctx.fillStyle = bg
        ctx.fill()
        ctx.stroke()
      }
      // Bucket body (bold dark with crisp white vertical stripes)
      ctx.beginPath()
      ctx.moveTo(-0.74, -0.18)
      ctx.lineTo(0.74, -0.18)
      ctx.lineTo(0.52, 0.84)
      ctx.lineTo(-0.52, 0.84)
      ctx.closePath()
      ctx.fillStyle = fg
      ctx.fill()
      ctx.stroke()

      // White stripes inside bucket
      ctx.fillStyle = bg
      const stripes = [
        [-0.46, -0.22, -0.34, -0.14],
        [-0.08, 0.16, -0.05, 0.12],
        [0.3, 0.52, 0.22, 0.4],
      ] as const
      for (const [x1, x2, bx1, bx2] of stripes) {
        ctx.beginPath()
        ctx.moveTo(x1, -0.1)
        ctx.lineTo(x2, -0.1)
        ctx.lineTo(bx2, 0.74)
        ctx.lineTo(bx1, 0.74)
        ctx.closePath()
        ctx.fill()
      }
    },
  },
  {
    id: 'ok-hand',
    aspect: 0.88,
    minSize: 3.5,
    maxSize: 6.2,
    draw(ctx, fg, bg) {
      setupStroke(ctx, fg, 0.1)
      // Three raised fingers (clean white fills with bold black outlines, touching the palm)
      const fingers = [
        [-0.08, -0.14, -0.34, -0.78, -0.26, -0.48],
        [0.14, -0.18, 0.16, -0.84, 0.18, -0.52],
        [0.34, -0.06, 0.62, -0.54, 0.5, -0.32],
      ] as const
      for (const [x0, y0, x1, y1, cx, cy] of fingers) {
        ctx.beginPath()
        ctx.moveTo(x0, y0)
        ctx.quadraticCurveTo(cx, cy, x1, y1)
        ctx.lineWidth = 0.28
        ctx.strokeStyle = fg
        ctx.stroke()
        ctx.lineWidth = 0.12
        ctx.strokeStyle = bg
        ctx.stroke()
      }

      // Main rounded hand silhouette
      ctx.strokeStyle = fg
      ctx.lineWidth = 0.11
      ctx.fillStyle = bg
      ctx.beginPath()
      ctx.moveTo(-0.56, 0.16)
      ctx.bezierCurveTo(-0.62, -0.32, 0.04, -0.44, 0.44, -0.16)
      ctx.bezierCurveTo(0.72, 0.04, 0.68, 0.66, 0.16, 0.78)
      ctx.bezierCurveTo(-0.34, 0.88, -0.62, 0.52, -0.56, 0.16)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()

      // Inner OK circle hole (index + thumb pinch)
      ctx.beginPath()
      ctx.ellipse(-0.18, 0.24, 0.24, 0.28, -0.18, 0, Math.PI * 2)
      ctx.fillStyle = bg
      ctx.fill()
      ctx.stroke()

      // Subtle thumb tip crease
      ctx.beginPath()
      ctx.moveTo(-0.46, 0.04)
      ctx.quadraticCurveTo(-0.16, -0.14, 0.06, 0.12)
      ctx.lineWidth = 0.09
      ctx.stroke()
    },
  },
  {
    id: 'angel-face',
    aspect: 1,
    minSize: 2.8,
    maxSize: 4.6,
    draw(ctx, fg, bg) {
      setupStroke(ctx, fg, 0.11)
      // Floating halo
      ctx.beginPath()
      ctx.ellipse(0, -0.7, 0.54, 0.16, 0, 0, Math.PI * 2)
      ctx.fillStyle = bg
      ctx.fill()
      ctx.stroke()

      // Face circle
      ctx.beginPath()
      ctx.arc(0, 0.12, 0.68, 0, Math.PI * 2)
      ctx.fillStyle = bg
      ctx.fill()
      ctx.stroke()

      // Happy closed eyes
      ctx.lineWidth = 0.095
      ctx.beginPath()
      ctx.arc(-0.26, 0.06, 0.13, Math.PI * 1.1, Math.PI * 1.9)
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(0.26, 0.06, 0.13, Math.PI * 1.1, Math.PI * 1.9)
      ctx.stroke()

      // Smile
      ctx.beginPath()
      ctx.arc(0, 0.24, 0.26, 0.2, Math.PI - 0.2)
      ctx.stroke()
    },
  },
  {
    id: 'cow-face',
    aspect: 1.05,
    minSize: 2.8,
    maxSize: 4.5,
    draw(ctx, fg, bg) {
      setupStroke(ctx, fg, 0.1)
      // Ears
      ctx.fillStyle = fg
      ctx.beginPath()
      ctx.ellipse(-0.74, -0.26, 0.22, 0.14, -0.35, 0, Math.PI * 2)
      ctx.ellipse(0.74, -0.26, 0.22, 0.14, 0.35, 0, Math.PI * 2)
      ctx.fill()
      // Little horns
      ctx.beginPath()
      ctx.moveTo(-0.44, -0.56)
      ctx.quadraticCurveTo(-0.56, -0.84, -0.28, -0.78)
      ctx.moveTo(0.44, -0.56)
      ctx.quadraticCurveTo(0.56, -0.84, 0.28, -0.78)
      ctx.stroke()

      // Head outline
      ctx.fillStyle = bg
      roundedRectPath(ctx, -0.58, -0.62, 1.16, 1.24, 0.44)
      ctx.fill()
      ctx.stroke()

      // Black forehead cow patch
      ctx.fillStyle = fg
      ctx.beginPath()
      ctx.arc(-0.26, -0.32, 0.28, 0, Math.PI * 2)
      ctx.fill()

      // Eyes
      ctx.fillStyle = fg
      ctx.beginPath()
      ctx.arc(-0.26, -0.08, 0.08, 0, Math.PI * 2)
      ctx.arc(0.26, -0.08, 0.08, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = bg
      ctx.beginPath()
      ctx.arc(-0.26, -0.09, 0.035, 0, Math.PI * 2)
      ctx.fill()

      // Big oval snout
      ctx.fillStyle = bg
      ctx.beginPath()
      ctx.ellipse(0, 0.38, 0.56, 0.34, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()

      // Nostrils
      ctx.fillStyle = fg
      ctx.beginPath()
      ctx.ellipse(-0.22, 0.36, 0.07, 0.1, -0.2, 0, Math.PI * 2)
      ctx.ellipse(0.22, 0.36, 0.07, 0.1, 0.2, 0, Math.PI * 2)
      ctx.fill()
    },
  },
  {
    id: 'cake',
    aspect: 1,
    minSize: 2.8,
    maxSize: 4.4,
    draw(ctx, fg, bg) {
      setupStroke(ctx, fg, 0.1)
      // 3 Candles
      for (const cx of [-0.38, 0, 0.38]) {
        ctx.beginPath()
        ctx.moveTo(cx, -0.14)
        ctx.lineTo(cx, -0.52)
        ctx.stroke()
        // Candle flame
        ctx.fillStyle = fg
        ctx.beginPath()
        ctx.ellipse(cx, -0.72, 0.09, 0.14, 0, 0, Math.PI * 2)
        ctx.fill()
      }
      // Cake base
      ctx.fillStyle = fg
      roundedRectPath(ctx, -0.74, -0.12, 1.48, 0.9, 0.22)
      ctx.fill()
      ctx.stroke()

      // White frosting wave on top
      ctx.fillStyle = bg
      ctx.beginPath()
      ctx.moveTo(-0.68, -0.06)
      ctx.lineTo(0.68, -0.06)
      ctx.lineTo(0.68, 0.24)
      ctx.quadraticCurveTo(0.42, 0.42, 0.22, 0.22)
      ctx.quadraticCurveTo(0, 0.44, -0.22, 0.22)
      ctx.quadraticCurveTo(-0.46, 0.42, -0.68, 0.22)
      ctx.closePath()
      ctx.fill()

      // Cute white dots on cake belly
      for (const dx of [-0.38, 0, 0.38]) {
        ctx.beginPath()
        ctx.arc(dx, 0.56, 0.08, 0, Math.PI * 2)
        ctx.fill()
      }
    },
  },
  {
    id: 'shark',
    aspect: 1.15,
    minSize: 2.6,
    maxSize: 4.8,
    draw(ctx, fg, bg) {
      setupStroke(ctx, fg, 0.09)
      // Curved shark body
      ctx.fillStyle = fg
      ctx.beginPath()
      ctx.moveTo(-0.84, -0.12)
      ctx.quadraticCurveTo(-0.18, -0.74, 0.66, -0.14)
      ctx.lineTo(0.9, -0.44)
      ctx.lineTo(0.74, 0.1)
      ctx.lineTo(0.92, 0.46)
      ctx.quadraticCurveTo(0.32, 0.3, -0.1, 0.52)
      ctx.quadraticCurveTo(-0.46, 0.4, -0.28, 0.14)
      ctx.quadraticCurveTo(-0.62, 0.16, -0.84, -0.12)
      ctx.closePath()
      ctx.fill()

      // Dorsal fin
      ctx.beginPath()
      ctx.moveTo(-0.08, -0.42)
      ctx.quadraticCurveTo(0.18, -0.92, 0.36, -0.34)
      ctx.closePath()
      ctx.fill()

      // White belly & toothy mouth
      ctx.fillStyle = bg
      ctx.beginPath()
      ctx.moveTo(-0.7, -0.02)
      ctx.quadraticCurveTo(-0.2, 0.14, 0.46, 0.08)
      ctx.quadraticCurveTo(-0.08, 0.38, -0.44, 0.24)
      ctx.closePath()
      ctx.fill()

      // Eye
      ctx.beginPath()
      ctx.arc(-0.44, -0.2, 0.08, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = fg
      ctx.beginPath()
      ctx.arc(-0.46, -0.2, 0.04, 0, Math.PI * 2)
      ctx.fill()
    },
  },
  {
    id: 'penguin',
    aspect: 0.85,
    minSize: 3,
    maxSize: 4.8,
    draw(ctx, fg, bg) {
      setupStroke(ctx, fg, 0.09)
      // Plump body
      ctx.fillStyle = fg
      ctx.beginPath()
      ctx.ellipse(0, 0.08, 0.58, 0.78, 0, 0, Math.PI * 2)
      ctx.fill()

      // Head
      ctx.beginPath()
      ctx.arc(0, -0.52, 0.4, 0, Math.PI * 2)
      ctx.fill()

      // Flippers
      ctx.beginPath()
      ctx.ellipse(-0.62, 0.08, 0.16, 0.42, 0.28, 0, Math.PI * 2)
      ctx.ellipse(0.62, 0.08, 0.16, 0.42, -0.28, 0, Math.PI * 2)
      ctx.fill()

      // White belly
      ctx.fillStyle = bg
      ctx.beginPath()
      ctx.ellipse(0, 0.16, 0.38, 0.56, 0, 0, Math.PI * 2)
      ctx.fill()

      // White eye circles
      ctx.beginPath()
      ctx.arc(-0.16, -0.56, 0.12, 0, Math.PI * 2)
      ctx.arc(0.16, -0.56, 0.12, 0, Math.PI * 2)
      ctx.fill()

      // Pupils & Beak
      ctx.fillStyle = fg
      ctx.beginPath()
      ctx.arc(-0.14, -0.56, 0.055, 0, Math.PI * 2)
      ctx.arc(0.14, -0.56, 0.055, 0, Math.PI * 2)
      ctx.fill()

      ctx.fillStyle = bg
      ctx.beginPath()
      ctx.moveTo(-0.14, -0.4)
      ctx.lineTo(0.14, -0.4)
      ctx.lineTo(0, -0.22)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()

      // Feet
      ctx.fillStyle = fg
      ctx.beginPath()
      ctx.ellipse(-0.26, 0.84, 0.2, 0.09, -0.1, 0, Math.PI * 2)
      ctx.ellipse(0.26, 0.84, 0.2, 0.09, 0.1, 0, Math.PI * 2)
      ctx.fill()
    },
  },
  {
    id: 'horse-head',
    aspect: 0.95,
    minSize: 3,
    maxSize: 4.8,
    draw(ctx, fg, bg) {
      setupStroke(ctx, fg, 0.1)
      // Spiky dark mane on right side
      ctx.fillStyle = fg
      ctx.beginPath()
      ctx.moveTo(0.08, -0.78)
      ctx.lineTo(0.56, -0.56)
      ctx.lineTo(0.42, -0.28)
      ctx.lineTo(0.76, -0.02)
      ctx.lineTo(0.54, 0.3)
      ctx.lineTo(0.8, 0.78)
      ctx.lineTo(0.1, 0.78)
      ctx.closePath()
      ctx.fill()

      // Head & snout outline
      ctx.fillStyle = bg
      ctx.beginPath()
      ctx.moveTo(-0.12, -0.76)
      ctx.lineTo(0.12, -0.88)
      ctx.lineTo(0.22, -0.52)
      ctx.quadraticCurveTo(0.54, -0.12, 0.44, 0.78)
      ctx.lineTo(-0.22, 0.78)
      ctx.quadraticCurveTo(-0.16, 0.34, -0.34, 0.26)
      ctx.quadraticCurveTo(-0.74, 0.32, -0.78, 0.04)
      ctx.quadraticCurveTo(-0.82, -0.22, -0.4, -0.46)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()

      // Eye & nostril
      ctx.fillStyle = fg
      ctx.beginPath()
      ctx.arc(-0.14, -0.26, 0.09, 0, Math.PI * 2)
      ctx.arc(-0.56, 0.02, 0.065, 0, Math.PI * 2)
      ctx.fill()
    },
  },
  {
    id: 'strawberry',
    aspect: 0.92,
    minSize: 2.6,
    maxSize: 4.4,
    draw(ctx, fg, bg) {
      setupStroke(ctx, fg, 0.11)
      // Berry outline
      ctx.fillStyle = bg
      ctx.beginPath()
      ctx.moveTo(0, 0.84)
      ctx.bezierCurveTo(-0.82, 0.42, -0.84, -0.44, 0, -0.46)
      ctx.bezierCurveTo(0.84, -0.44, 0.82, 0.42, 0, 0.84)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()

      // Leaf crown on top
      ctx.fillStyle = fg
      ctx.beginPath()
      ctx.moveTo(-0.52, -0.44)
      ctx.lineTo(-0.2, -0.68)
      ctx.lineTo(0, -0.48)
      ctx.lineTo(0.22, -0.68)
      ctx.lineTo(0.52, -0.44)
      ctx.lineTo(0.22, -0.24)
      ctx.lineTo(0, -0.38)
      ctx.lineTo(-0.22, -0.24)
      ctx.closePath()
      ctx.fill()
      // Stem
      ctx.beginPath()
      ctx.moveTo(0, -0.58)
      ctx.quadraticCurveTo(0.06, -0.84, 0.24, -0.88)
      ctx.stroke()

      // Seeds
      const seeds = [
        [-0.32, -0.06],
        [0.02, -0.04],
        [0.34, -0.06],
        [-0.22, 0.26],
        [0.2, 0.26],
        [0, 0.52],
      ] as const
      for (const [sx, sy] of seeds) {
        ctx.beginPath()
        ctx.ellipse(sx, sy, 0.055, 0.09, 0.12, 0, Math.PI * 2)
        ctx.fill()
      }
    },
  },
  {
    id: 'eight-ball',
    aspect: 1,
    minSize: 2.2,
    maxSize: 4.2,
    draw(ctx, fg, bg) {
      setupStroke(ctx, fg, 0.08)
      // Solid black ball
      ctx.fillStyle = fg
      ctx.beginPath()
      ctx.arc(0, 0, 0.84, 0, Math.PI * 2)
      ctx.fill()

      // White inner circle
      ctx.fillStyle = bg
      ctx.beginPath()
      ctx.arc(-0.08, -0.08, 0.42, 0, Math.PI * 2)
      ctx.fill()

      // Hand-drawn 8
      ctx.strokeStyle = fg
      ctx.lineWidth = 0.1
      ctx.beginPath()
      ctx.arc(-0.08, -0.2, 0.12, 0, Math.PI * 2)
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(-0.08, 0.05, 0.15, 0, Math.PI * 2)
      ctx.stroke()

      // Glossy white crescent highlight
      ctx.strokeStyle = bg
      ctx.lineWidth = 0.08
      ctx.beginPath()
      ctx.arc(0, 0, 0.64, 0.45, 1.15)
      ctx.stroke()
    },
  },
  {
    id: 'flame',
    aspect: 0.86,
    minSize: 2.6,
    maxSize: 5.0,
    draw(ctx, fg, bg) {
      setupStroke(ctx, fg, 0.09)
      ctx.fillStyle = fg
      ctx.beginPath()
      ctx.moveTo(0, 0.86)
      ctx.bezierCurveTo(-0.76, 0.82, -0.82, 0.14, -0.42, -0.28)
      ctx.quadraticCurveTo(-0.44, 0.02, -0.22, -0.02)
      ctx.bezierCurveTo(-0.34, -0.46, -0.04, -0.78, 0.12, -0.9)
      ctx.bezierCurveTo(0.14, -0.52, 0.48, -0.34, 0.44, -0.02)
      ctx.quadraticCurveTo(0.62, -0.18, 0.68, -0.36)
      ctx.bezierCurveTo(0.84, 0.18, 0.64, 0.84, 0, 0.86)
      ctx.closePath()
      ctx.fill()

      // Clean white inner flame tongue
      ctx.fillStyle = bg
      ctx.beginPath()
      ctx.moveTo(0, 0.68)
      ctx.bezierCurveTo(-0.34, 0.64, -0.32, 0.22, 0.02, -0.14)
      ctx.bezierCurveTo(0.32, 0.22, 0.34, 0.64, 0, 0.68)
      ctx.closePath()
      ctx.fill()
    },
  },
  {
    id: 'guitar',
    aspect: 1,
    minSize: 2.8,
    maxSize: 4.6,
    draw(ctx, fg, bg) {
      setupStroke(ctx, fg, 0.11)
      ctx.save()
      ctx.rotate(-0.78)
      // Body
      ctx.fillStyle = fg
      ctx.beginPath()
      ctx.ellipse(-0.32, 0, 0.44, 0.38, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.beginPath()
      ctx.ellipse(0.02, 0, 0.28, 0.26, 0, 0, Math.PI * 2)
      ctx.fill()
      // White soundhole / pickguard
      ctx.fillStyle = bg
      ctx.beginPath()
      ctx.arc(-0.22, 0, 0.15, 0, Math.PI * 2)
      ctx.fill()
      // Neck
      ctx.strokeStyle = fg
      ctx.lineWidth = 0.16
      ctx.beginPath()
      ctx.moveTo(0.16, 0)
      ctx.lineTo(0.84, 0)
      ctx.stroke()
      // Headstock
      ctx.fillStyle = fg
      roundedRectPath(ctx, 0.76, -0.14, 0.24, 0.28, 0.06)
      ctx.fill()
      // White string stripe
      ctx.strokeStyle = bg
      ctx.lineWidth = 0.04
      ctx.beginPath()
      ctx.moveTo(-0.48, 0)
      ctx.lineTo(0.8, 0)
      ctx.stroke()
      ctx.restore()
    },
  },
  {
    id: 'poop',
    aspect: 1,
    minSize: 2.3,
    maxSize: 4,
    draw(ctx, fg, bg) {
      setupStroke(ctx, fg, 0.08)
      ctx.fillStyle = fg
      // Bottom swirl
      roundedRectPath(ctx, -0.76, 0.24, 1.52, 0.54, 0.27)
      ctx.fill()
      // Mid swirl
      roundedRectPath(ctx, -0.56, -0.18, 1.12, 0.48, 0.24)
      ctx.fill()
      // Top swirl + tip
      ctx.beginPath()
      ctx.arc(0, -0.34, 0.34, 0, Math.PI * 2)
      ctx.fill()
      ctx.beginPath()
      ctx.moveTo(-0.2, -0.52)
      ctx.quadraticCurveTo(0.06, -0.94, 0.22, -0.44)
      ctx.fill()

      // Big white googly eyes
      ctx.fillStyle = bg
      ctx.beginPath()
      ctx.arc(-0.24, 0.14, 0.17, 0, Math.PI * 2)
      ctx.arc(0.24, 0.14, 0.17, 0, Math.PI * 2)
      ctx.fill()
      // Pupils
      ctx.fillStyle = fg
      ctx.beginPath()
      ctx.arc(-0.22, 0.14, 0.075, 0, Math.PI * 2)
      ctx.arc(0.22, 0.14, 0.075, 0, Math.PI * 2)
      ctx.fill()
      // Big smile
      ctx.strokeStyle = bg
      ctx.lineWidth = 0.085
      ctx.beginPath()
      ctx.arc(0, 0.4, 0.24, 0.15, Math.PI - 0.15)
      ctx.stroke()
    },
  },
  {
    id: 'bear-face',
    aspect: 1,
    minSize: 2.4,
    maxSize: 4.2,
    draw(ctx, fg, bg) {
      setupStroke(ctx, fg, 0.09)
      ctx.fillStyle = fg
      // Round ears
      ctx.beginPath()
      ctx.arc(-0.56, -0.52, 0.28, 0, Math.PI * 2)
      ctx.arc(0.56, -0.52, 0.28, 0, Math.PI * 2)
      ctx.fill()
      // Head
      ctx.beginPath()
      ctx.arc(0, 0.06, 0.72, 0, Math.PI * 2)
      ctx.fill()

      // White inner ears
      ctx.fillStyle = bg
      ctx.beginPath()
      ctx.arc(-0.56, -0.52, 0.13, 0, Math.PI * 2)
      ctx.arc(0.56, -0.52, 0.13, 0, Math.PI * 2)
      ctx.fill()

      // White snout oval
      ctx.beginPath()
      ctx.ellipse(0, 0.26, 0.36, 0.28, 0, 0, Math.PI * 2)
      ctx.fill()

      // White eyes
      ctx.beginPath()
      ctx.arc(-0.26, -0.1, 0.09, 0, Math.PI * 2)
      ctx.arc(0.26, -0.1, 0.09, 0, Math.PI * 2)
      ctx.fill()

      // Nose & cute mouth
      ctx.fillStyle = fg
      ctx.beginPath()
      ctx.ellipse(0, 0.16, 0.12, 0.08, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = fg
      ctx.lineWidth = 0.07
      ctx.beginPath()
      ctx.moveTo(0, 0.22)
      ctx.lineTo(0, 0.34)
      ctx.moveTo(-0.14, 0.36)
      ctx.quadraticCurveTo(0, 0.44, 0.14, 0.36)
      ctx.stroke()
    },
  },
  {
    id: 'cat-face',
    aspect: 1.05,
    minSize: 2.5,
    maxSize: 4.3,
    draw(ctx, fg, bg) {
      setupStroke(ctx, fg, 0.11)
      ctx.fillStyle = bg
      ctx.beginPath()
      ctx.moveTo(-0.62, -0.16)
      ctx.lineTo(-0.64, -0.78)
      ctx.lineTo(-0.16, -0.44)
      ctx.quadraticCurveTo(0, -0.5, 0.16, -0.44)
      ctx.lineTo(0.64, -0.78)
      ctx.lineTo(0.62, -0.16)
      ctx.bezierCurveTo(0.8, 0.44, 0.44, 0.78, 0, 0.78)
      ctx.bezierCurveTo(-0.44, 0.78, -0.8, 0.44, -0.62, -0.16)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()

      // Eyes & nose
      ctx.fillStyle = fg
      ctx.beginPath()
      ctx.arc(-0.26, 0.04, 0.095, 0, Math.PI * 2)
      ctx.arc(0.26, 0.04, 0.095, 0, Math.PI * 2)
      ctx.fill()

      ctx.beginPath()
      ctx.moveTo(-0.1, 0.22)
      ctx.lineTo(0.1, 0.22)
      ctx.lineTo(0, 0.34)
      ctx.closePath()
      ctx.fill()

      // Whiskers
      ctx.lineWidth = 0.075
      ctx.beginPath()
      ctx.moveTo(-0.48, 0.18)
      ctx.lineTo(-0.84, 0.12)
      ctx.moveTo(-0.48, 0.34)
      ctx.lineTo(-0.82, 0.42)
      ctx.moveTo(0.48, 0.18)
      ctx.lineTo(0.84, 0.12)
      ctx.moveTo(0.48, 0.34)
      ctx.lineTo(0.82, 0.42)
      ctx.stroke()
    },
  },
  {
    id: 'clapperboard',
    aspect: 1.08,
    minSize: 2.3,
    maxSize: 3.8,
    draw(ctx, fg, bg) {
      setupStroke(ctx, fg, 0.09)
      // Bottom slate
      ctx.fillStyle = fg
      roundedRectPath(ctx, -0.74, -0.16, 1.48, 0.92, 0.12)
      ctx.fill()
      // White info lines on slate
      ctx.strokeStyle = bg
      ctx.lineWidth = 0.08
      ctx.beginPath()
      ctx.moveTo(-0.52, 0.14)
      ctx.lineTo(0.52, 0.14)
      ctx.moveTo(-0.52, 0.44)
      ctx.lineTo(0.16, 0.44)
      ctx.stroke()

      // Angled top clapper arm
      ctx.save()
      ctx.translate(-0.72, -0.22)
      ctx.rotate(-0.24)
      ctx.fillStyle = fg
      roundedRectPath(ctx, 0, -0.34, 1.46, 0.32, 0.08)
      ctx.fill()
      // Diagonal white stripes
      ctx.fillStyle = bg
      for (const sx of [0.22, 0.64, 1.06]) {
        ctx.beginPath()
        ctx.moveTo(sx, -0.32)
        ctx.lineTo(sx + 0.18, -0.32)
        ctx.lineTo(sx + 0.06, -0.04)
        ctx.lineTo(sx - 0.12, -0.04)
        ctx.closePath()
        ctx.fill()
      }
      ctx.restore()
    },
  },
  {
    id: 'sushi',
    aspect: 1.12,
    minSize: 2.6,
    maxSize: 4.4,
    draw(ctx, fg, bg) {
      setupStroke(ctx, fg, 0.1)
      // Oval maki roll top & dark nori wrap
      ctx.fillStyle = fg
      roundedRectPath(ctx, -0.74, -0.2, 1.48, 0.82, 0.32)
      ctx.fill()
      // Crisp white rice top ellipse
      ctx.fillStyle = bg
      ctx.beginPath()
      ctx.ellipse(0, -0.2, 0.72, 0.34, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
      // Dark center filling (salmon/tuna roll)
      ctx.fillStyle = fg
      ctx.beginPath()
      ctx.ellipse(0, -0.2, 0.32, 0.16, 0, 0, Math.PI * 2)
      ctx.fill()
      // White sheen on nori wrap
      ctx.strokeStyle = bg
      ctx.lineWidth = 0.075
      ctx.beginPath()
      ctx.moveTo(-0.48, 0.24)
      ctx.lineTo(-0.16, 0.34)
      ctx.stroke()
    },
  },
  {
    id: 'paw-big',
    aspect: 1,
    minSize: 2.2,
    maxSize: 3.8,
    draw(ctx, fg) {
      ctx.fillStyle = fg
      // Main pad
      ctx.beginPath()
      ctx.moveTo(0, -0.04)
      ctx.bezierCurveTo(-0.52, -0.06, -0.66, 0.56, -0.22, 0.74)
      ctx.quadraticCurveTo(0, 0.64, 0.22, 0.74)
      ctx.bezierCurveTo(0.66, 0.56, 0.52, -0.06, 0, -0.04)
      ctx.fill()
      // 4 toe beans
      const toes = [
        [-0.58, -0.16, 0.16, 0.22, -0.3],
        [-0.22, -0.52, 0.17, 0.24, -0.12],
        [0.22, -0.52, 0.17, 0.24, 0.12],
        [0.58, -0.16, 0.16, 0.22, 0.3],
      ] as const
      for (const [tx, ty, rx, ry, rot] of toes) {
        ctx.beginPath()
        ctx.ellipse(tx, ty, rx, ry, rot, 0, Math.PI * 2)
        ctx.fill()
      }
    },
  },
  {
    id: 'rocket',
    aspect: 0.9,
    minSize: 2.8,
    maxSize: 4.6,
    draw(ctx, fg, bg) {
      setupStroke(ctx, fg, 0.1)
      // Side fins
      ctx.fillStyle = fg
      ctx.beginPath()
      ctx.moveTo(-0.42, 0.12)
      ctx.lineTo(-0.82, 0.64)
      ctx.lineTo(-0.34, 0.56)
      ctx.closePath()
      ctx.fill()
      ctx.beginPath()
      ctx.moveTo(0.42, 0.12)
      ctx.lineTo(0.82, 0.64)
      ctx.lineTo(0.34, 0.56)
      ctx.closePath()
      ctx.fill()

      // Rocket hull
      ctx.fillStyle = bg
      ctx.beginPath()
      ctx.moveTo(0, -0.88)
      ctx.bezierCurveTo(0.56, -0.44, 0.54, 0.28, 0.34, 0.62)
      ctx.lineTo(-0.34, 0.62)
      ctx.bezierCurveTo(-0.54, 0.28, -0.56, -0.44, 0, -0.88)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()

      // Dark nosecone tip
      ctx.fillStyle = fg
      ctx.beginPath()
      ctx.moveTo(0, -0.88)
      ctx.quadraticCurveTo(0.28, -0.64, 0.34, -0.44)
      ctx.lineTo(-0.34, -0.44)
      ctx.quadraticCurveTo(-0.28, -0.64, 0, -0.88)
      ctx.closePath()
      ctx.fill()

      // Round porthole window
      ctx.fillStyle = fg
      ctx.beginPath()
      ctx.arc(0, -0.04, 0.24, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = bg
      ctx.beginPath()
      ctx.arc(0, -0.04, 0.12, 0, Math.PI * 2)
      ctx.fill()

      // Exhaust flame
      ctx.fillStyle = fg
      ctx.beginPath()
      ctx.moveTo(-0.2, 0.64)
      ctx.lineTo(0, 0.94)
      ctx.lineTo(0.2, 0.64)
      ctx.closePath()
      ctx.fill()
    },
  },
  {
    id: 'coffee-cup',
    aspect: 1.05,
    minSize: 2.6,
    maxSize: 4.2,
    draw(ctx, fg, bg) {
      setupStroke(ctx, fg, 0.11)
      // Handle
      ctx.beginPath()
      ctx.arc(0.52, 0.22, 0.28, -Math.PI * 0.45, Math.PI * 0.45)
      ctx.stroke()
      // Mug body
      ctx.fillStyle = fg
      roundedRectPath(ctx, -0.68, -0.22, 1.18, 0.96, 0.24)
      ctx.fill()
      ctx.stroke()
      // White belly stripe
      ctx.fillStyle = bg
      ctx.fillRect(-0.62, 0.1, 1.06, 0.3)
      // Rising steam curls
      ctx.strokeStyle = fg
      ctx.lineWidth = 0.085
      for (const sx of [-0.34, -0.06, 0.22]) {
        ctx.beginPath()
        ctx.moveTo(sx, -0.38)
        ctx.quadraticCurveTo(sx - 0.12, -0.58, sx + 0.04, -0.78)
        ctx.stroke()
      }
    },
  },
  {
    id: 'pizza',
    aspect: 0.95,
    minSize: 2.6,
    maxSize: 4.3,
    draw(ctx, fg, bg) {
      setupStroke(ctx, fg, 0.11)
      // Crust arc
      ctx.fillStyle = fg
      ctx.beginPath()
      ctx.moveTo(-0.74, -0.44)
      ctx.quadraticCurveTo(0, -0.9, 0.74, -0.44)
      ctx.lineTo(0.62, -0.22)
      ctx.quadraticCurveTo(0, -0.62, -0.62, -0.22)
      ctx.closePath()
      ctx.fill()

      // Cheese triangle
      ctx.fillStyle = bg
      ctx.beginPath()
      ctx.moveTo(-0.64, -0.28)
      ctx.quadraticCurveTo(0, -0.64, 0.64, -0.28)
      ctx.lineTo(0, 0.86)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()

      // Pepperoni circles
      ctx.fillStyle = fg
      const peps = [
        [-0.22, -0.14, 0.14],
        [0.24, -0.08, 0.13],
        [-0.02, 0.26, 0.14],
      ] as const
      for (const [px, py, pr] of peps) {
        ctx.beginPath()
        ctx.arc(px, py, pr, 0, Math.PI * 2)
        ctx.fill()
      }
    },
  },
  {
    id: 'ghost-big',
    aspect: 0.92,
    minSize: 2.6,
    maxSize: 4.3,
    draw(ctx, fg, bg) {
      setupStroke(ctx, fg, 0.11)
      ctx.fillStyle = bg
      ctx.beginPath()
      ctx.arc(0, -0.16, 0.64, Math.PI, 0)
      ctx.lineTo(0.64, 0.74)
      ctx.quadraticCurveTo(0.42, 0.54, 0.22, 0.74)
      ctx.quadraticCurveTo(0, 0.54, -0.22, 0.74)
      ctx.quadraticCurveTo(-0.42, 0.54, -0.64, 0.74)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()

      // Big ink eyes & cute o-mouth
      ctx.fillStyle = fg
      ctx.beginPath()
      ctx.ellipse(-0.22, -0.12, 0.12, 0.16, 0, 0, Math.PI * 2)
      ctx.ellipse(0.22, -0.12, 0.12, 0.16, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.beginPath()
      ctx.ellipse(0, 0.22, 0.11, 0.14, 0, 0, Math.PI * 2)
      ctx.fill()
    },
  },
  {
    id: 'sun-face',
    aspect: 1,
    minSize: 2.6,
    maxSize: 4.2,
    draw(ctx, fg, bg) {
      setupStroke(ctx, fg, 0.1)
      // 8 rays
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4
        ctx.beginPath()
        ctx.moveTo(Math.cos(a) * 0.58, Math.sin(a) * 0.58)
        ctx.lineTo(Math.cos(a) * 0.86, Math.sin(a) * 0.86)
        ctx.stroke()
      }
      // Face disc
      ctx.fillStyle = bg
      ctx.beginPath()
      ctx.arc(0, 0, 0.48, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
      // Eyes & grin
      ctx.fillStyle = fg
      ctx.beginPath()
      ctx.arc(-0.16, -0.06, 0.065, 0, Math.PI * 2)
      ctx.arc(0.16, -0.06, 0.065, 0, Math.PI * 2)
      ctx.fill()
      ctx.lineWidth = 0.08
      ctx.beginPath()
      ctx.arc(0, 0.06, 0.18, 0.2, Math.PI - 0.2)
      ctx.stroke()
    },
  },
  {
    id: 'crown-big',
    aspect: 1.15,
    minSize: 2.4,
    maxSize: 4,
    draw(ctx, fg, bg) {
      setupStroke(ctx, fg, 0.1)
      ctx.fillStyle = fg
      ctx.beginPath()
      ctx.moveTo(-0.76, 0.58)
      ctx.lineTo(-0.84, -0.44)
      ctx.lineTo(-0.32, 0.04)
      ctx.lineTo(0, -0.64)
      ctx.lineTo(0.32, 0.04)
      ctx.lineTo(0.84, -0.44)
      ctx.lineTo(0.76, 0.58)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()

      // White jewel cutouts
      ctx.fillStyle = bg
      for (const jx of [-0.42, 0, 0.42]) {
        ctx.beginPath()
        ctx.arc(jx, 0.28, 0.11, 0, Math.PI * 2)
        ctx.fill()
      }
    },
  },
  {
    id: 'donut',
    aspect: 1,
    minSize: 2.5,
    maxSize: 4.1,
    draw(ctx, fg, bg) {
      setupStroke(ctx, fg, 0.11)
      // Outer ring
      ctx.fillStyle = fg
      ctx.beginPath()
      ctx.arc(0, 0, 0.8, 0, Math.PI * 2)
      ctx.fill()
      // Inner hole
      ctx.fillStyle = bg
      ctx.beginPath()
      ctx.arc(0, 0, 0.3, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
      // White sprinkles
      ctx.strokeStyle = bg
      ctx.lineWidth = 0.085
      const spr = [
        [-0.5, -0.24, -0.34, -0.42],
        [0.14, -0.56, 0.36, -0.46],
        [0.52, 0.06, 0.46, 0.28],
        [-0.12, 0.56, 0.12, 0.54],
        [-0.54, 0.22, -0.4, 0.4],
      ] as const
      for (const [x0, y0, x1, y1] of spr) {
        ctx.beginPath()
        ctx.moveTo(x0, y0)
        ctx.lineTo(x1, y1)
        ctx.stroke()
      }
    },
  },
  {
    id: 'skull-cute',
    aspect: 0.96,
    minSize: 2.5,
    maxSize: 4.2,
    draw(ctx, fg, bg) {
      setupStroke(ctx, fg, 0.11)
      ctx.fillStyle = bg
      // Cranium + jaw
      ctx.beginPath()
      ctx.arc(0, -0.14, 0.68, Math.PI * 0.85, Math.PI * 0.15)
      ctx.lineTo(0.46, 0.66)
      ctx.lineTo(-0.46, 0.66)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()

      // Big black eye sockets
      ctx.fillStyle = fg
      ctx.beginPath()
      ctx.arc(-0.26, -0.06, 0.19, 0, Math.PI * 2)
      ctx.arc(0.26, -0.06, 0.19, 0, Math.PI * 2)
      ctx.fill()
      // Nose
      ctx.beginPath()
      ctx.moveTo(0, 0.14)
      ctx.lineTo(-0.09, 0.32)
      ctx.lineTo(0.09, 0.32)
      ctx.closePath()
      ctx.fill()
      // Teeth lines
      ctx.lineWidth = 0.08
      for (const tx of [-0.18, 0, 0.18]) {
        ctx.beginPath()
        ctx.moveTo(tx, 0.48)
        ctx.lineTo(tx, 0.66)
        ctx.stroke()
      }
    },
  },
] as const

/* ============================================================================
 * TIER 2: 20 SOLID-CENTER 1x1 MICRO-SILHOUETTE DOODLES (ZERO PLAIN DOTS!)
 * Local coords: [-0.5, 0.5] x [-0.5, 0.5] (1 QR module = 1.0 unit)
 * ========================================================================== */

export const MICRO_SILHOUETTE_DOODLES: readonly MicroSilhouetteDoodle[] = [
  {
    id: 'heart',
    draw(ctx, fg) {
      ctx.fillStyle = fg
      ctx.beginPath()
      ctx.moveTo(0, 0.46)
      ctx.bezierCurveTo(-0.62, 0.08, -0.6, -0.46, -0.22, -0.44)
      ctx.bezierCurveTo(-0.06, -0.42, 0, -0.24, 0, -0.18)
      ctx.bezierCurveTo(0, -0.24, 0.06, -0.42, 0.22, -0.44)
      ctx.bezierCurveTo(0.6, -0.46, 0.62, 0.08, 0, 0.46)
      ctx.closePath()
      ctx.fill()
    },
  },
  {
    id: 'star',
    draw(ctx, fg) {
      ctx.fillStyle = fg
      ctx.beginPath()
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5
        const r = i % 2 === 0 ? 0.54 : 0.26
        const x = Math.cos(a) * r
        const y = Math.sin(a) * r
        if (i === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.closePath()
      ctx.fill()
    },
  },
  {
    id: 'sparkle',
    draw(ctx, fg) {
      ctx.fillStyle = fg
      ctx.beginPath()
      ctx.moveTo(0, -0.54)
      ctx.quadraticCurveTo(0.16, -0.16, 0.54, 0)
      ctx.quadraticCurveTo(0.16, 0.16, 0, 0.54)
      ctx.quadraticCurveTo(-0.16, 0.16, -0.54, 0)
      ctx.quadraticCurveTo(-0.16, -0.16, 0, -0.54)
      ctx.closePath()
      ctx.fill()
    },
  },
  {
    id: 'diamond',
    draw(ctx, fg) {
      ctx.fillStyle = fg
      ctx.beginPath()
      ctx.moveTo(-0.34, -0.38)
      ctx.lineTo(0.34, -0.38)
      ctx.lineTo(0.52, -0.06)
      ctx.lineTo(0, 0.48)
      ctx.lineTo(-0.52, -0.06)
      ctx.closePath()
      ctx.fill()
    },
  },
  {
    id: 'house',
    draw(ctx, fg) {
      ctx.fillStyle = fg
      ctx.beginPath()
      ctx.moveTo(0, -0.5)
      ctx.lineTo(0.52, -0.02)
      ctx.lineTo(0.38, -0.02)
      ctx.lineTo(0.38, 0.46)
      ctx.lineTo(-0.38, 0.46)
      ctx.lineTo(-0.38, -0.02)
      ctx.lineTo(-0.52, -0.02)
      ctx.closePath()
      ctx.fill()
    },
  },
  {
    id: 'crown',
    draw(ctx, fg) {
      ctx.fillStyle = fg
      ctx.beginPath()
      ctx.moveTo(-0.46, 0.4)
      ctx.lineTo(-0.5, -0.32)
      ctx.lineTo(-0.18, -0.02)
      ctx.lineTo(0, -0.44)
      ctx.lineTo(0.18, -0.02)
      ctx.lineTo(0.5, -0.32)
      ctx.lineTo(0.46, 0.4)
      ctx.closePath()
      ctx.fill()
    },
  },
  {
    id: 'tree',
    draw(ctx, fg) {
      ctx.fillStyle = fg
      ctx.beginPath()
      ctx.moveTo(0, -0.52)
      ctx.lineTo(0.4, -0.04)
      ctx.lineTo(0.24, -0.04)
      ctx.lineTo(0.48, 0.34)
      ctx.lineTo(0.14, 0.34)
      ctx.lineTo(0.14, 0.5)
      ctx.lineTo(-0.14, 0.5)
      ctx.lineTo(-0.14, 0.34)
      ctx.lineTo(-0.48, 0.34)
      ctx.lineTo(-0.24, -0.04)
      ctx.lineTo(-0.4, -0.04)
      ctx.closePath()
      ctx.fill()
    },
  },
  {
    id: 'mushroom',
    draw(ctx, fg) {
      ctx.fillStyle = fg
      // Cap
      ctx.beginPath()
      ctx.arc(0, 0.04, 0.48, Math.PI, 0)
      ctx.closePath()
      ctx.fill()
      // Thick stem
      roundedRectPath(ctx, -0.24, -0.02, 0.48, 0.48, 0.14)
      ctx.fill()
    },
  },
  {
    id: 'fish',
    draw(ctx, fg) {
      ctx.fillStyle = fg
      ctx.beginPath()
      ctx.ellipse(-0.08, 0, 0.36, 0.28, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.beginPath()
      ctx.moveTo(0.2, 0)
      ctx.lineTo(0.52, -0.3)
      ctx.lineTo(0.52, 0.3)
      ctx.closePath()
      ctx.fill()
    },
  },
  {
    id: 'ghost',
    draw(ctx, fg, bg) {
      ctx.fillStyle = fg
      ctx.beginPath()
      ctx.arc(0, -0.08, 0.4, Math.PI, 0)
      ctx.lineTo(0.4, 0.44)
      ctx.lineTo(0.2, 0.3)
      ctx.lineTo(0, 0.44)
      ctx.lineTo(-0.2, 0.3)
      ctx.lineTo(-0.4, 0.44)
      ctx.closePath()
      ctx.fill()
      // Tiny off-center eye specks (center (0,0) stays solid black!)
      ctx.fillStyle = bg
      ctx.beginPath()
      ctx.arc(-0.15, -0.18, 0.055, 0, Math.PI * 2)
      ctx.arc(0.15, -0.18, 0.055, 0, Math.PI * 2)
      ctx.fill()
    },
  },
  {
    id: 'cloud',
    draw(ctx, fg) {
      ctx.fillStyle = fg
      ctx.beginPath()
      ctx.arc(-0.22, 0.08, 0.26, 0, Math.PI * 2)
      ctx.arc(0.22, 0.08, 0.26, 0, Math.PI * 2)
      ctx.arc(0, -0.12, 0.3, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillRect(-0.24, 0.06, 0.48, 0.28)
    },
  },
  {
    id: 'bolt',
    draw(ctx, fg) {
      ctx.fillStyle = fg
      ctx.beginPath()
      ctx.moveTo(0.12, -0.52)
      ctx.lineTo(-0.42, 0.06)
      ctx.lineTo(-0.04, 0.06)
      ctx.lineTo(-0.18, 0.52)
      ctx.lineTo(0.42, -0.08)
      ctx.lineTo(0.04, -0.08)
      ctx.closePath()
      ctx.fill()
    },
  },
  {
    id: 'drop',
    draw(ctx, fg) {
      ctx.fillStyle = fg
      ctx.beginPath()
      ctx.moveTo(0, -0.5)
      ctx.bezierCurveTo(0.48, -0.02, 0.46, 0.46, 0, 0.46)
      ctx.bezierCurveTo(-0.46, 0.46, -0.48, -0.02, 0, -0.5)
      ctx.closePath()
      ctx.fill()
    },
  },
  {
    id: 'cat',
    draw(ctx, fg) {
      ctx.fillStyle = fg
      ctx.beginPath()
      ctx.arc(0, 0.08, 0.38, 0, Math.PI * 2)
      ctx.fill()
      // Pointy ears
      ctx.beginPath()
      ctx.moveTo(-0.36, -0.04)
      ctx.lineTo(-0.4, -0.46)
      ctx.lineTo(-0.06, -0.24)
      ctx.moveTo(0.36, -0.04)
      ctx.lineTo(0.4, -0.46)
      ctx.lineTo(0.06, -0.24)
      ctx.fill()
    },
  },
  {
    id: 'bunny',
    draw(ctx, fg) {
      ctx.fillStyle = fg
      ctx.beginPath()
      ctx.arc(0, 0.14, 0.34, 0, Math.PI * 2)
      ctx.fill()
      ctx.beginPath()
      ctx.ellipse(-0.16, -0.26, 0.12, 0.28, -0.15, 0, Math.PI * 2)
      ctx.ellipse(0.16, -0.26, 0.12, 0.28, 0.15, 0, Math.PI * 2)
      ctx.fill()
    },
  },
  {
    id: 'apple',
    draw(ctx, fg) {
      ctx.fillStyle = fg
      ctx.beginPath()
      ctx.arc(-0.14, 0.08, 0.32, 0, Math.PI * 2)
      ctx.arc(0.14, 0.08, 0.32, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = fg
      ctx.lineWidth = 0.12
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(0, -0.22)
      ctx.quadraticCurveTo(0.08, -0.44, 0.22, -0.46)
      ctx.stroke()
    },
  },
  {
    id: 'paw',
    draw(ctx, fg) {
      ctx.fillStyle = fg
      ctx.beginPath()
      ctx.ellipse(0, 0.12, 0.32, 0.28, 0, 0, Math.PI * 2)
      ctx.fill()
      for (const [tx, ty] of [
        [-0.32, -0.16],
        [0, -0.32],
        [0.32, -0.16],
      ] as const) {
        ctx.beginPath()
        ctx.arc(tx, ty, 0.14, 0, Math.PI * 2)
        ctx.fill()
      }
    },
  },
  {
    id: 'flower',
    draw(ctx, fg) {
      ctx.fillStyle = fg
      for (let i = 0; i < 5; i++) {
        const a = (i * Math.PI * 2) / 5 - Math.PI / 2
        ctx.beginPath()
        ctx.arc(Math.cos(a) * 0.24, Math.sin(a) * 0.24, 0.22, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.beginPath()
      ctx.arc(0, 0, 0.24, 0, Math.PI * 2)
      ctx.fill()
    },
  },
  {
    id: 'note',
    draw(ctx, fg) {
      ctx.fillStyle = fg
      ctx.beginPath()
      ctx.ellipse(-0.08, 0.12, 0.3, 0.24, -0.25, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = fg
      ctx.lineWidth = 0.16
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(0.14, 0.08)
      ctx.lineTo(0.14, -0.44)
      ctx.lineTo(0.42, -0.28)
      ctx.stroke()
    },
  },
] as const
