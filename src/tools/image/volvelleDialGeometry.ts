/**
 * Pure polar geometry, circular fisheye, annular sector path builder,
 * and analytical damped harmonic Spring solver for the Image Converter
 * rotary format wheel (zero external dependencies, NaN-safe).
 *
 * Angles are measured in radians clockwise from 12 o'clock (0 = top).
 */

export const TAU = Math.PI * 2
export type RadiusFn = (angle: number) => number

export const clamp = (v: number, min = 0, max = 1): number =>
  Math.min(max, Math.max(min, v))

export const mix = (a: number, b: number, t: number): number => a + (b - a) * t

export const smoothstep = (edge0: number, edge1: number, x: number): number => {
  if (edge1 === edge0) return x < edge0 ? 0 : 1
  const t = clamp((x - edge0) / (edge1 - edge0))
  return t * t * (3 - 2 * t)
}

/** Wrap any angle delta into [-PI, PI) for shortest-arc interpolation. */
export const wrapAngle = (a: number): number => {
  if (!Number.isFinite(a)) return 0
  return ((((a + Math.PI) % TAU) + TAU) % TAU) - Math.PI
}

/** Polar to SVG cartesian coordinates (clockwise from 12 o'clock). */
export const polarToXY = (r: number, angle: number): [number, number] => [
  r * Math.sin(angle),
  -r * Math.cos(angle),
]

/** Smooth Gaussian bell curve centered at 0. */
export const bell = (delta: number, spread: number): number => {
  if (spread <= 0) return 0
  const u = delta / spread
  return Math.exp(-(u * u))
}

/**
 * Leung & Apperley 1D circular fisheye distortion on angular offsets.
 * Expands space around focus (delta = 0) and compresses the opposite side
 * while always preserving an exact full 2*PI turn.
 */
export const fisheyeAngle = (delta: number, power: number): number => {
  if (!Number.isFinite(delta) || !Number.isFinite(power) || power <= 1e-6) {
    return delta
  }
  const sign = Math.sign(delta)
  const abs = Math.abs(delta)
  const x = abs / Math.PI
  if (x > 1) {
    return sign * (TAU - fisheyeAngle(TAU - abs, power))
  }
  return (sign * Math.PI * (power + 1) * x) / (power * x + 1)
}

const fmt = (n: number): string => (Number.isFinite(n) ? n.toFixed(2) : '0')
const pt = ([x, y]: [number, number]): string => `${fmt(x)} ${fmt(y)}`
const BEZIER_K = 0.56

/**
 * Generates an SVG path for a rounded annular sector whose inner and outer
 * radii can vary smoothly with angle, maintaining a constant pixel gap along
 * the radial dividers.
 */
export function ringSectorPath(
  a0: number,
  a1: number,
  inner: RadiusFn,
  outer: RadiusFn,
  gap: number,
  corner: number,
): string {
  if (!Number.isFinite(a0) || !Number.isFinite(a1) || a1 <= a0) return ''
  const mid = (a0 + a1) / 2
  const ri = inner(mid)
  const ro = outer(mid)
  if (!Number.isFinite(ri) || !Number.isFinite(ro) || ro - ri < 1) return ''

  const tuck = (r: number) =>
    Math.asin(Math.min(0.99, gap / 2 / Math.max(r, 1)))
  const wide = (a1 - a0 - 2 * tuck(ri)) * ri
  if (wide < 1.5) return ''

  const c = Math.max(0, Math.min(corner, wide / 2.05, (ro - ri) / 2.05))

  const arc = (rFn: RadiusFn, from: number, to: number): string => {
    const steps = Math.max(3, Math.min(96, Math.ceil(Math.abs(to - from) / 0.045)))
    let out = ''
    for (let i = 1; i <= steps; i++) {
      const a = mix(from, to, i / steps)
      out += `L${pt(polarToXY(rFn(a), a))}`
    }
    return out
  }

  const bend = (
    r0: number,
    t0: number,
    rc: number,
    tc: number,
    r1: number,
    t1: number,
  ): string =>
    `C${pt(polarToXY(mix(r0, rc, BEZIER_K), mix(t0, tc, BEZIER_K)))} ${pt(
      polarToXY(mix(r1, rc, BEZIER_K), mix(t1, tc, BEZIER_K)),
    )} ${pt(polarToXY(r1, t1))}`

  const ol = a0 + tuck(ro)
  const or = a1 - tuck(ro)
  const il = a0 + tuck(ri)
  const ir = a1 - tuck(ri)
  const Ol = outer(ol)
  const Or = outer(or)
  const Il = inner(il)
  const Ir = inner(ir)
  const side = (r: number, isLeft: boolean) =>
    isLeft ? a0 + tuck(r) : a1 - tuck(r)

  const oStart = ol + c / Math.max(Ol, 1)
  const oEnd = or - c / Math.max(Or, 1)
  const iEnd = ir - c / Math.max(Ir, 1)
  const iStart = il + c / Math.max(Il, 1)

  return (
    `M${pt(polarToXY(outer(oStart), oStart))}` +
    arc(outer, oStart, oEnd) +
    bend(outer(oEnd), oEnd, Or, or, Or - c, side(Or - c, false)) +
    `L${pt(polarToXY(Ir + c, side(Ir + c, false)))}` +
    bend(Ir + c, side(Ir + c, false), Ir, ir, inner(iEnd), iEnd) +
    arc(inner, iEnd, iStart) +
    bend(inner(iStart), iStart, Il, il, Il + c, side(Il + c, true)) +
    `L${pt(polarToXY(Ol - c, side(Ol - c, true)))}` +
    bend(Ol - c, side(Ol - c, true), Ol, ol, outer(oStart), oStart) +
    'Z'
  )
}

/** Closed smooth organic contour sampled around 360 degrees. */
export function blobPath(radius: RadiusFn, samples = 96): string {
  const n = Math.max(12, Math.min(240, Math.floor(samples)))
  let d = ''
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU
    d += `${i === 0 ? 'M' : 'L'}${pt(polarToXY(radius(a), a))}`
  }
  return `${d}Z`
}

/**
 * Exact analytical damped harmonic oscillator.
 * Retargetable mid-flight without velocity discontinuities; automatically
 * settles to exact goal so rAF loops can idle at 0% CPU.
 */
export class Spring {
  v = 0
  goal: number
  private w = 18
  private z = 1

  constructor(public x: number) {
    this.goal = x
  }

  to(goal: number, duration = 0.28, damping = 0.92): void {
    this.goal = Number.isFinite(goal) ? goal : this.goal
    const safeDur = Math.max(0.04, duration)
    this.w = 5.2 / safeDur
    this.z = Math.max(0.2, damping)
  }

  set(x: number): void {
    const safe = Number.isFinite(x) ? x : 0
    this.x = safe
    this.goal = safe
    this.v = 0
  }

  step(dt: number, snap: boolean): boolean {
    const d = this.x - this.goal
    if (snap || (Math.abs(d) < 4e-4 && Math.abs(this.v) < 4e-3)) {
      this.set(this.goal)
      return false
    }
    const w = this.w
    const z = this.z
    const e = Math.exp(-z * w * dt)
    if (z >= 1) {
      const c = this.v + w * d
      this.x = this.goal + (d + c * dt) * e
      this.v = (this.v - c * w * dt) * e
    } else {
      const q = w * Math.sqrt(Math.max(1e-6, 1 - z * z))
      const c = (this.v + z * w * d) / q
      const cos = Math.cos(q * dt)
      const sin = Math.sin(q * dt)
      this.x = this.goal + e * (d * cos + c * sin)
      this.v = e * ((c * q - z * w * d) * cos - (d * q + z * w * c) * sin)
    }
    return true
  }
}
