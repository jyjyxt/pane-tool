import { useEffect, useRef } from 'react'
import { cn } from '#/components/ui/Primitives'
import { pad2 } from '#/tools/time/timeFormat'

export interface ShadowPuppetClockProps {
  timeZone: string
  scale: 'compact' | 'large' | 'giant'
  isFullscreen: boolean
  dimMode: boolean
  use24h: boolean
  showSeconds: boolean
  gongSound: boolean
  ariaLabel?: string
}

// Logical canvas space (16:10 theatre aspect ratio)
const STAGE_W = 1200
const STAGE_H = 750
const FRAME_T = 36
const SCREEN_X = FRAME_T
const SCREEN_Y = FRAME_T
const SCREEN_W = STAGE_W - FRAME_T * 2
const SCREEN_H = STAGE_H - FRAME_T * 2

// Bead counter layout across upper linen screen
const BEAD_COUNT = 60
const CORD_LEFT_X = 96
const CORD_RIGHT_X = 1104
const CORD_Y = 94
const CORD_SAG = 5.5
const PACK_LEFT_START = 118
const PACK_RIGHT_END = 1082
const REGULAR_PITCH = 10.8
const DIAMOND_PITCH = 18.2

interface BeadSlot {
  index: number
  isDiamond: boolean
  leftX: number
  rightX: number
}

const BEAD_SLOTS: readonly BeadSlot[] = (() => {
  const widths: number[] = []
  let totalWidth = 0
  for (let i = 0; i < BEAD_COUNT; i++) {
    const isDiamond = (i + 1) % 10 === 0
    const w = isDiamond ? DIAMOND_PITCH : REGULAR_PITCH
    widths.push(w)
    totalWidth += w
  }
  const availableSpan = PACK_RIGHT_END - PACK_LEFT_START
  const gap = Math.max(80, availableSpan - totalWidth)
  const slots: BeadSlot[] = []
  let cursor = PACK_LEFT_START
  for (let i = 0; i < BEAD_COUNT; i++) {
    const w = widths[i]
    const leftX = cursor + w * 0.5
    slots.push({
      index: i,
      isDiamond: (i + 1) % 10 === 0,
      leftX,
      rightX: leftX + gap,
    })
    cursor += w
  }
  return slots
})()

// Dyed translucent hide palette (designed for `multiply` blend over warm lamplit linen)
const HIDE = {
  crimson: '#C42B22',
  crimsonDeep: '#991E18',
  jade: '#1E8264',
  jadeDeep: '#15614A',
  jadeBright: '#2E9978',
  saffron: '#DB961E',
  saffronBright: '#E8AD32',
  amberDeep: '#AE6B14',
  indigo: '#274E6B',
  indigoDeep: '#1B364B',
  parchment: '#F4E5BE',
  parchmentLight: '#F9EED2',
  ink: '#221712',
  inkSoft: '#3A281E',
  rod: 'rgba(42, 27, 18, 0.36)',
  rodNear: 'rgba(34, 21, 14, 0.54)',
} as const

// Gong anchor coordinates
const GONG_PIVOT_X = 728
const GONG_PIVOT_Y = 276
const GONG_REST_Y = 414
const GONG_RADIUS = 64

// Shared Web Audio state for optional soft bronze gong chime (strictly muted unless user opts in)
let gongAudioCtx: AudioContext | null = null

function getGongAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  try {
    if (!gongAudioCtx || gongAudioCtx.state === 'closed') {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext
      if (!AudioCtor) return null
      gongAudioCtx = new AudioCtor()
    }
    if (gongAudioCtx.state !== 'running') {
      void gongAudioCtx.resume().catch(() => {})
    }
    return gongAudioCtx
  } catch {
    return null
  }
}

export function unlockGongAudio(): void {
  const ctx = getGongAudioContext()
  if (!ctx) return
  try {
    if (ctx.state !== 'running') {
      void ctx.resume().catch(() => {})
    }
    const buffer = ctx.createBuffer(1, 1, ctx.sampleRate || 22050)
    const src = ctx.createBufferSource()
    src.buffer = buffer
    src.connect(ctx.destination)
    src.start(0)
  } catch {
    // Ignore restricted AudioContext errors
  }
}

function playSoftGongStrike(accent: 'normal' | 'ten' | 'minute'): void {
  const ctx = getGongAudioContext()
  if (!ctx || ctx.state !== 'running') return
  try {
    const now = ctx.currentTime
    const master = ctx.createGain()
    const baseGain = accent === 'minute' ? 0.14 : accent === 'ten' ? 0.11 : 0.08
    const decay = accent === 'minute' ? 1.35 : accent === 'ten' ? 0.95 : 0.62

    master.gain.setValueAtTime(0.0001, now)
    master.gain.linearRampToValueAtTime(baseGain, now + 0.008)
    master.gain.exponentialRampToValueAtTime(0.0001, now + decay)
    master.connect(ctx.destination)

    // Warm small Chinese bronze gong (xiao luo) inharmonic partial cluster
    const partials: Array<[number, number, OscillatorType, number]> = [
      [accent === 'minute' ? 286 : 330, 1.0, 'sine', decay],
      [accent === 'minute' ? 438 : 508, 0.55, 'triangle', decay * 0.8],
      [accent === 'minute' ? 682 : 792, 0.28, 'sine', decay * 0.58],
      [accent === 'minute' ? 1040 : 1190, 0.12, 'sine', decay * 0.35],
    ]

    for (const [freq, amp, type, dur] of partials) {
      const osc = ctx.createOscillator()
      const pGain = ctx.createGain()
      osc.type = type
      osc.frequency.setValueAtTime(freq, now)
      // Subtle metallic pitch bloom characteristic of a struck bronze gong
      osc.frequency.exponentialRampToValueAtTime(freq * 0.992, now + dur)
      pGain.gain.setValueAtTime(amp, now)
      pGain.gain.exponentialRampToValueAtTime(0.001, now + dur)
      osc.connect(pGain)
      pGain.connect(master)
      osc.start(now)
      osc.stop(now + dur + 0.03)
      osc.onended = () => {
        try {
          osc.disconnect()
          pGain.disconnect()
        } catch {
          // ignore
        }
      }
    }
  } catch {
    // Ignore audio scheduling errors
  }
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v
}

function easeOutCubic(t: number): number {
  const x = 1 - clamp01(t)
  return 1 - x * x * x
}

function easeInOutCubic(t: number): number {
  const x = clamp01(t)
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2
}

function easeOutBackGentle(t: number): number {
  const x = clamp01(t)
  const c1 = 0.72
  const c3 = c1 + 1
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2)
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

interface HmsTime {
  h24: number
  m: number
  s: number
}

function resolveHmsInTimeZone(
  date: Date,
  timeZone: string,
  formatter: Intl.DateTimeFormat | null,
): HmsTime {
  if (timeZone !== 'local' && formatter) {
    try {
      const parts = formatter.formatToParts(date)
      let h24 = date.getHours()
      let m = date.getMinutes()
      let s = date.getSeconds()
      for (const part of parts) {
        const num = Number(part.value)
        if (!Number.isFinite(num)) continue
        if (part.type === 'hour') h24 = num === 24 ? 0 : num
        else if (part.type === 'minute') m = num
        else if (part.type === 'second') s = num
      }
      return { h24, m, s }
    } catch {
      // fall through to local time
    }
  }
  return {
    h24: date.getHours(),
    m: date.getMinutes(),
    s: date.getSeconds(),
  }
}

function createLinenPattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  if (typeof document === 'undefined') return null
  const tile = document.createElement('canvas')
  tile.width = 96
  tile.height = 96
  const tctx = tile.getContext('2d')
  if (!tctx) return null

  tctx.clearRect(0, 0, 96, 96)

  // Subtle woven linen warp & weft threads
  for (let y = 0; y < 96; y += 3) {
    const alpha = 0.028 + ((y * 17) % 7) * 0.004
    tctx.fillStyle = `rgba(98, 62, 26, ${alpha.toFixed(4)})`
    tctx.fillRect(0, y, 96, 1)
  }
  for (let x = 0; x < 96; x += 3) {
    const alpha = 0.024 + ((x * 23) % 7) * 0.004
    tctx.fillStyle = `rgba(116, 74, 32, ${alpha.toFixed(4)})`
    tctx.fillRect(x, 0, 1, 96)
  }

  // Organic flax slubs
  tctx.fillStyle = 'rgba(135, 88, 36, 0.055)'
  tctx.fillRect(10, 18, 19, 1.2)
  tctx.fillRect(54, 42, 24, 1.2)
  tctx.fillRect(26, 75, 16, 1.2)
  tctx.fillRect(68, 12, 1.2, 18)
  tctx.fillRect(18, 52, 1.2, 20)

  return ctx.createPattern(tile, 'repeat')
}

function cordYAt(x: number): number {
  const u = (x - CORD_LEFT_X) / (CORD_RIGHT_X - CORD_LEFT_X)
  return CORD_Y + 4 * CORD_SAG * u * (1 - u)
}

/**
 * Compute crane strike envelope in [-0.45 .. 1.0]:
 *   - 0.0  = poised rest
 *   - -0.45 = coiled backswing anticipation right before second boundary (f in 0.83..0.98)
 *   - +1.0 = sharp beak strike onto gong boss at f = 0.04
 */
function getCraneStrikeEnvelope(f: number): number {
  if (f < 0.04) {
    // Final whip from coiled anticipation (-0.42) right into gong boss (+1.0)
    const u = f / 0.04
    return lerp(-0.42, 1.0, easeOutCubic(u))
  }
  if (f < 0.14) {
    // Crisp elastic recoil off the bronze boss
    const u = (f - 0.04) / 0.1
    return lerp(1.0, 0.16, easeOutCubic(u))
  }
  if (f < 0.42) {
    // Graceful settle back to poised rest
    const u = (f - 0.14) / 0.28
    return lerp(0.16, 0.0, easeInOutCubic(u))
  }
  if (f < 0.82) {
    return 0
  }
  // Anticipation backswing preparing for the next second's strike
  const u = (f - 0.82) / 0.18
  return lerp(0.0, -0.42, easeInOutCubic(u))
}

/**
 * Draw a pierced rosette / plum-blossom cutout subpath inside an open path
 * (used with ctx.fill('evenodd') so the warm lamplit screen shines right through!)
 */
function addFlowerCutout(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  petals = 5,
): void {
  const petalR = r * (petals > 5 ? 0.24 : 0.29)
  const orbitR = r * 0.62
  for (let i = 0; i < petals; i++) {
    const a = (i * Math.PI * 2) / petals - Math.PI / 2
    const px = cx + Math.cos(a) * orbitR
    const py = cy + Math.sin(a) * orbitR
    ctx.moveTo(px + petalR, py)
    ctx.arc(px, py, petalR, 0, Math.PI * 2)
  }
  const coreR = r * 0.16
  ctx.moveTo(cx + coreR, cy)
  ctx.arc(cx, cy, coreR, 0, Math.PI * 2)
}

function addDiamondCutout(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
): void {
  ctx.moveTo(cx, cy - ry)
  ctx.lineTo(cx + rx, cy)
  ctx.lineTo(cx, cy + ry)
  ctx.lineTo(cx - rx, cy)
  ctx.closePath()
}

function addTeardropCutout(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
): void {
  ctx.moveTo(cx, cy - ry)
  ctx.quadraticCurveTo(cx + rx, cy + ry * 0.2, cx, cy + ry)
  ctx.quadraticCurveTo(cx - rx, cy + ry * 0.2, cx, cy - ry)
  ctx.closePath()
}

function addRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w * 0.5, h * 0.5)
  ctx.moveTo(x + radius, y)
  ctx.lineTo(x + w - radius, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius)
  ctx.lineTo(x + w, y + h - radius)
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h)
  ctx.lineTo(x + radius, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius)
  ctx.lineTo(x, y + radius)
  ctx.quadraticCurveTo(x, y, x + radius, y)
  ctx.closePath()
}

function drawJointPin(ctx: CanvasRenderingContext2D, x: number, y: number, r = 3.2): void {
  ctx.save()
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fillStyle = HIDE.ink
  ctx.fill()
  ctx.beginPath()
  ctx.arc(x, y, r * 0.42, 0, Math.PI * 2)
  ctx.fillStyle = HIDE.saffronBright
  ctx.fill()
  ctx.restore()
}

function drawControlRod(
  ctx: CanvasRenderingContext2D,
  attachX: number,
  attachY: number,
  bottomX: number,
  alphaScale = 1,
): void {
  ctx.save()
  const grad = ctx.createLinearGradient(attachX, attachY, bottomX, STAGE_H - FRAME_T)
  grad.addColorStop(0, `rgba(34, 21, 14, ${(0.52 * alphaScale).toFixed(3)})`)
  grad.addColorStop(0.55, `rgba(42, 27, 18, ${(0.34 * alphaScale).toFixed(3)})`)
  grad.addColorStop(1, `rgba(48, 32, 20, ${(0.18 * alphaScale).toFixed(3)})`)
  ctx.strokeStyle = grad
  ctx.lineWidth = 2.4
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(attachX, attachY)
  ctx.lineTo(bottomX, STAGE_H - FRAME_T + 2)
  ctx.stroke()

  // Tiny leather loop / wire pin at rod attachment point
  ctx.beginPath()
  ctx.arc(attachX, attachY, 3.0, 0, Math.PI * 2)
  ctx.strokeStyle = HIDE.ink
  ctx.lineWidth = 1.4
  ctx.stroke()
  ctx.restore()
}

function drawBacklitLinenScreen(
  ctx: CanvasRenderingContext2D,
  linenPattern: CanvasPattern | null,
  flicker: number,
  lampDx: number,
  lampDy: number,
  screenX: number,
  screenY: number,
  screenW: number,
  screenH: number,
): void {
  // Base warm oil-lamplit linen radial gradient filling the full aperture
  const lampX = screenX + screenW * 0.5 + lampDx
  const lampY = screenY + screenH * 0.54 + lampDy
  const radius = Math.hypot(screenW * 0.62, screenH * 0.62)
  const grad = ctx.createRadialGradient(lampX, lampY, Math.min(screenW, screenH) * 0.04, lampX, lampY, radius)

  const hi = clamp01((flicker - 0.94) / 0.12)
  const coreLight = Math.round(lerp(247, 255, hi))
  const coreGreen = Math.round(lerp(232, 244, hi))
  const coreBlue = Math.round(lerp(186, 206, hi))

  grad.addColorStop(0, `rgb(${coreLight}, ${coreGreen}, ${coreBlue})`)
  grad.addColorStop(0.38, `rgb(${Math.round(244 * flicker)}, ${Math.round(218 * flicker)}, ${Math.round(160 * flicker)})`)
  grad.addColorStop(0.74, `rgb(${Math.round(220 * flicker)}, ${Math.round(176 * flicker)}, ${Math.round(108 * flicker)})`)
  grad.addColorStop(1, `rgb(${Math.round(176 * flicker)}, ${Math.round(126 * flicker)}, ${Math.round(68 * flicker)})`)

  ctx.fillStyle = grad
  ctx.fillRect(screenX, screenY, screenW, screenH)

  // Woven linen cloth grain
  if (linenPattern) {
    ctx.save()
    ctx.fillStyle = linenPattern
    ctx.fillRect(screenX, screenY, screenW, screenH)
    ctx.restore()
  }

  // Soft warm inner shadow cast by the wooden frame onto the taut linen
  const topH = Math.min(44, screenH * 0.06)
  const topShadow = ctx.createLinearGradient(0, screenY, 0, screenY + topH)
  topShadow.addColorStop(0, 'rgba(66, 36, 14, 0.34)')
  topShadow.addColorStop(1, 'rgba(66, 36, 14, 0)')
  ctx.fillStyle = topShadow
  ctx.fillRect(screenX, screenY, screenW, topH)

  const botH = Math.min(52, screenH * 0.07)
  const bottomShadow = ctx.createLinearGradient(0, screenY + screenH, 0, screenY + screenH - botH)
  bottomShadow.addColorStop(0, 'rgba(66, 36, 14, 0.38)')
  bottomShadow.addColorStop(1, 'rgba(66, 36, 14, 0)')
  ctx.fillStyle = bottomShadow
  ctx.fillRect(screenX, screenY + screenH - botH, screenW, botH)

  const sideW = Math.min(36, screenW * 0.04)
  const leftShadow = ctx.createLinearGradient(screenX, 0, screenX + sideW, 0)
  leftShadow.addColorStop(0, 'rgba(66, 36, 14, 0.28)')
  leftShadow.addColorStop(1, 'rgba(66, 36, 14, 0)')
  ctx.fillStyle = leftShadow
  ctx.fillRect(screenX, screenY, sideW, screenH)

  const rightShadow = ctx.createLinearGradient(screenX + screenW, 0, screenX + screenW - sideW, 0)
  rightShadow.addColorStop(0, 'rgba(66, 36, 14, 0.28)')
  rightShadow.addColorStop(1, 'rgba(66, 36, 14, 0)')
  ctx.fillStyle = rightShadow
  ctx.fillRect(screenX + screenW - sideW, screenY, sideW, screenH)
}

function drawScenery(
  ctx: CanvasRenderingContext2D,
  tSec: number,
  leftEdgeX = SCREEN_X,
  rightEdgeX = SCREEN_X + SCREEN_W,
  bottomEdgeY = SCREEN_Y + SCREEN_H,
  isPortraitSuspended = false,
): void {
  const sway = Math.sin(tSec * 0.65) * 2.5

  // Stage ground rail & shadow-cut scholar's rock ledge extending continuously edge-to-edge
  // In portrait fullscreen, draw a sleek suspended theatre sill beneath the puppets instead of a heavy dark wall
  const sillBottomY = isPortraitSuspended ? 706 : bottomEdgeY
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(leftEdgeX, sillBottomY)
  ctx.lineTo(leftEdgeX, 668)
  ctx.lineTo(SCREEN_X, 668)
  ctx.quadraticCurveTo(180, 662, 340, 666)
  ctx.quadraticCurveTo(560, 670, 740, 665)
  // Scholar's rock (Taihu rock) mound beneath the crane on the right
  ctx.bezierCurveTo(808, 660, 822, 622, 875, 616)
  ctx.bezierCurveTo(918, 610, 962, 608, 1015, 620)
  ctx.bezierCurveTo(1062, 628, 1105, 612, SCREEN_X + SCREEN_W, 636)
  ctx.lineTo(rightEdgeX, 646)
  ctx.lineTo(rightEdgeX, sillBottomY)
  ctx.closePath()
  // Openwork rock hollows (Taihu stone holes letting lamplight shine through!)
  ctx.moveTo(898 + 16, 646)
  ctx.ellipse(898, 646, 16, 10, -0.18, 0, Math.PI * 2)
  ctx.moveTo(966 + 13, 648)
  ctx.ellipse(966, 648, 13, 8, 0.14, 0, Math.PI * 2)
  ctx.moveTo(1038 + 10, 654)
  ctx.ellipse(1038, 654, 10, 7, -0.1, 0, Math.PI * 2)

  ctx.fillStyle = HIDE.indigoDeep
  ctx.fill('evenodd')
  ctx.strokeStyle = HIDE.ink
  ctx.lineWidth = 2
  ctx.stroke()

  // Delicate translucent jade bamboo sprig rising gently on far left
  const bambooBaseX = Math.min(76, leftEdgeX + 44)
  ctx.save()
  ctx.strokeStyle = HIDE.jadeDeep
  ctx.lineWidth = 4.2
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(bambooBaseX, 672)
  ctx.quadraticCurveTo(bambooBaseX + 6 + sway * 0.4, 480, bambooBaseX - 8 + sway, 250)
  ctx.stroke()

  // Bamboo nodes
  for (const ny of [580, 492, 408, 326]) {
    const nx = bambooBaseX + ((672 - ny) / 422) * (-8 + sway)
    ctx.strokeStyle = HIDE.ink
    ctx.lineWidth = 2.2
    ctx.beginPath()
    ctx.moveTo(nx - 5, ny)
    ctx.lineTo(nx + 5, ny - 1)
    ctx.stroke()
  }

  // Bamboo leaves
  const drawBambooLeaf = (lx: number, ly: number, angle: number, len: number) => {
    ctx.save()
    ctx.translate(lx, ly)
    ctx.rotate(angle)
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.quadraticCurveTo(len * 0.42, -7, len, 0)
    ctx.quadraticCurveTo(len * 0.42, 7, 0, 0)
    ctx.closePath()
    ctx.fillStyle = HIDE.jade
    ctx.fill()
    ctx.strokeStyle = HIDE.inkSoft
    ctx.lineWidth = 1.1
    ctx.stroke()
    ctx.restore()
  }

  drawBambooLeaf(bambooBaseX + sway * 0.5, 492, -0.45, 52)
  drawBambooLeaf(bambooBaseX + sway * 0.5, 492, -0.82, 44)
  drawBambooLeaf(bambooBaseX - 2 + sway * 0.7, 408, -0.22, 58)
  drawBambooLeaf(bambooBaseX - 2 + sway * 0.7, 408, -0.62, 48)
  drawBambooLeaf(bambooBaseX - 5 + sway * 0.85, 326, -0.35, 54)
  drawBambooLeaf(bambooBaseX - 5 + sway * 0.85, 326, 0.14, 42)
  drawBambooLeaf(bambooBaseX - 8 + sway, 260, -0.58, 44)
  ctx.restore()

  // Pine bough peeking softly from upper-right edge (crane & pine = 松鹤延年)
  const pineAnchorX = Math.max(SCREEN_X + SCREEN_W + 4, rightEdgeX + 4)
  const pineTipX = Math.max(1036, rightEdgeX - 124)
  ctx.save()
  ctx.strokeStyle = HIDE.ink
  ctx.lineWidth = 6
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(pineAnchorX, 210)
  ctx.bezierCurveTo(pineAnchorX - 54, 216, pineTipX + 49, 240, pineTipX + sway * 0.5, 232)
  ctx.stroke()
  ctx.lineWidth = 3.5
  ctx.beginPath()
  ctx.moveTo(pineAnchorX - 58, 224)
  ctx.quadraticCurveTo(pineTipX + 46, 256, pineTipX + 18 + sway * 0.5, 266)
  ctx.stroke()

  // Stylized pine-needle fans (traditional shadow-puppet pine rosettes)
  const drawPineFan = (px: number, py: number, r: number, rot: number) => {
    ctx.save()
    ctx.translate(px, py)
    ctx.rotate(rot)
    ctx.beginPath()
    ctx.arc(0, 0, r, Math.PI * 1.05, Math.PI * 1.95)
    ctx.lineTo(0, 0)
    ctx.closePath()
    ctx.fillStyle = HIDE.jadeDeep
    ctx.fill()
    ctx.strokeStyle = HIDE.ink
    ctx.lineWidth = 1.4
    ctx.stroke()
    // Needle rays
    for (let i = -3; i <= 3; i++) {
      const a = -Math.PI / 2 + i * 0.2
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r)
      ctx.strokeStyle = HIDE.inkSoft
      ctx.lineWidth = 1
      ctx.stroke()
    }
    ctx.restore()
  }

  drawPineFan(pineTipX + 6 + sway * 0.5, 232, 26, -0.3)
  drawPineFan(pineTipX + 44 + sway * 0.3, 218, 28, -0.1)
  drawPineFan(pineAnchorX - 42, 206, 30, 0.1)
  drawPineFan(pineTipX + 26 + sway * 0.5, 264, 22, -0.4)
  ctx.restore()

  // Faint carved shadow cloud curl drifting subtly in upper-center open sky
  ctx.save()
  ctx.globalAlpha = 0.26
  const cx = 612 + Math.sin(tSec * 0.22) * 8
  const cy = 186
  ctx.beginPath()
  ctx.moveTo(cx - 56, cy + 6)
  ctx.bezierCurveTo(cx - 52, cy - 14, cx - 22, cy - 18, cx - 10, cy - 4)
  ctx.bezierCurveTo(cx - 2, cy - 22, cx + 32, cy - 20, cx + 38, cy - 2)
  ctx.bezierCurveTo(cx + 58, cy - 6, cx + 66, cy + 12, cx + 44, cy + 14)
  ctx.lineTo(cx - 46, cy + 14)
  ctx.closePath()
  ctx.fillStyle = HIDE.saffron
  ctx.fill()
  ctx.strokeStyle = HIDE.inkSoft
  ctx.lineWidth = 1.3
  ctx.stroke()
  ctx.restore()

  ctx.restore()
}

function drawBeadCounter(
  ctx: CanvasRenderingContext2D,
  seconds: number,
  subSec: number,
  reducedMotion: boolean,
): void {
  ctx.save()

  // Silk cord stretching across upper screen
  ctx.beginPath()
  ctx.moveTo(CORD_LEFT_X, CORD_Y)
  ctx.quadraticCurveTo(STAGE_W * 0.5, CORD_Y + CORD_SAG * 2, CORD_RIGHT_X, CORD_Y)
  ctx.strokeStyle = HIDE.ink
  ctx.lineWidth = 2.6
  ctx.stroke()

  // Left and right carved wooden peg anchors + hanging crimson silk tassels
  for (const pegX of [CORD_LEFT_X, CORD_RIGHT_X]) {
    // Peg disc
    ctx.beginPath()
    ctx.arc(pegX, CORD_Y, 7, 0, Math.PI * 2)
    ctx.fillStyle = HIDE.ink
    ctx.fill()
    ctx.beginPath()
    ctx.arc(pegX, CORD_Y, 3, 0, Math.PI * 2)
    ctx.fillStyle = HIDE.saffronBright
    ctx.fill()

    // Small decorative tassel hanging below peg
    ctx.beginPath()
    ctx.moveTo(pegX, CORD_Y + 7)
    ctx.lineTo(pegX, CORD_Y + 21)
    ctx.strokeStyle = HIDE.crimsonDeep
    ctx.lineWidth = 2.2
    ctx.stroke()

    ctx.beginPath()
    ctx.moveTo(pegX, CORD_Y + 19)
    ctx.lineTo(pegX - 5.5, CORD_Y + 37)
    ctx.lineTo(pegX + 5.5, CORD_Y + 37)
    ctx.closePath()
    ctx.fillStyle = HIDE.crimson
    ctx.fill()
    ctx.strokeStyle = HIDE.inkSoft
    ctx.lineWidth = 1.1
    ctx.stroke()
  }

  // Draw all 60 beads
  for (let i = 0; i < BEAD_COUNT; i++) {
    const slot = BEAD_SLOTS[i]
    let x: number

    if (seconds === 0) {
      // Start of each minute: all beads sweep gracefully back to the right-hand group
      if (reducedMotion || i === BEAD_COUNT - 1) {
        x = slot.rightX
      } else {
        // Rightmost beads of the left group peel off first in a silky wave
        const orderFromRight = (BEAD_COUNT - 2 - i) / (BEAD_COUNT - 2)
        const startT = 0.02 + orderFromRight * 0.3
        const localT = clamp01((subSec - startT) / 0.36)
        x = lerp(slot.leftX, slot.rightX, easeInOutCubic(localT))
      }
    } else if (i < seconds - 1) {
      x = slot.leftX
    } else if (i === seconds - 1) {
      // Active bead launched right as the crane strikes the gong (f = 0.04)
      if (reducedMotion) {
        x = slot.leftX
      } else if (subSec < 0.04) {
        x = slot.rightX
      } else {
        const localT = clamp01((subSec - 0.04) / 0.38)
        x = lerp(slot.rightX, slot.leftX, easeOutBackGentle(localT))
      }
    } else {
      x = slot.rightX
    }

    const y = cordYAt(x)

    if (slot.isDiamond) {
      // Every 10th bead: larger faceted jewel diamond with pierced center eye
      const rx = 8.4
      const ry = 13.0
      ctx.beginPath()
      ctx.moveTo(x, y - ry)
      ctx.lineTo(x + rx, y)
      ctx.lineTo(x, y + ry)
      ctx.lineTo(x - rx, y)
      ctx.closePath()
      // Pierced openwork center diamond so lamplight shines through
      addDiamondCutout(ctx, x, y, 2.7, 4.3)
      ctx.fillStyle = HIDE.crimson
      ctx.fill('evenodd')

      ctx.beginPath()
      ctx.moveTo(x, y - ry)
      ctx.lineTo(x + rx, y)
      ctx.lineTo(x, y + ry)
      ctx.lineTo(x - rx, y)
      ctx.closePath()
      ctx.strokeStyle = HIDE.ink
      ctx.lineWidth = 1.6
      ctx.stroke()
    } else {
      // Regular translucent jewel bead (slightly oblate lantern bead)
      const rx = 4.6
      const ry = 6.6
      ctx.beginPath()
      ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
      ctx.fillStyle = i % 10 < 5 ? HIDE.saffron : HIDE.jadeBright
      ctx.fill()
      ctx.strokeStyle = HIDE.inkSoft
      ctx.lineWidth = 1.25
      ctx.stroke()
    }
  }

  ctx.restore()
}

function drawScholarAndScroll(
  ctx: CanvasRenderingContext2D,
  hours24: number,
  minutes: number,
  seconds: number,
  subSec: number,
  tSec: number,
  use24h: boolean,
  reducedMotion: boolean,
): void {
  // Gentle living puppeteer cadence + subtle respectful lift at minute turn
  const breathe = reducedMotion ? 0 : Math.sin(tSec * 1.45) * 2.4
  const headNod = reducedMotion ? 0 : Math.sin(tSec * 0.92 + 0.6) * 0.032
  const minuteFlourish =
    !reducedMotion && seconds === 0 && subSec < 0.65
      ? Math.sin((subSec / 0.65) * Math.PI)
      : 0
  const scrollLift = -minuteFlourish * 6 + breathe * 0.65
  const sashSway = reducedMotion ? 0 : Math.sin(tSec * 1.25 - 0.5) * 0.055

  // Scholar anatomical anchors
  const hipX = 248
  const hipY = 468 + breathe * 0.35
  const shoulderX = 258
  const shoulderY = 334 + breathe * 0.6
  const neckX = 256
  const neckY = 304 + breathe * 0.7

  // Scroll geometry (prominent, crisp, warmly backlit)
  const scrollCX = 472
  const scrollCY = 392 + scrollLift
  const scrollW = 166
  const scrollH = 292
  const scrollLeft = scrollCX - scrollW * 0.5
  const scrollTop = scrollCY - scrollH * 0.5
  const scrollBottom = scrollCY + scrollH * 0.5

  // Hand target coordinates holding the top and bottom scroll rollers
  const upperHandX = scrollLeft - 10
  const upperHandY = scrollTop
  const lowerHandX = scrollLeft - 8
  const lowerHandY = scrollBottom

  ctx.save()

  // 1. Control rods (neck rod + two wrist rods extending down to bottom edge of screen)
  drawControlRod(ctx, neckX - 4, neckY + 12, neckX - 42, 0.9)
  drawControlRod(ctx, upperHandX + 2, upperHandY + 4, upperHandX - 18, 0.78)
  drawControlRod(ctx, lowerHandX + 4, lowerHandY + 4, lowerHandX + 16, 0.85)

  // 2. Back arm (upper arm + flowing wide sleeve reaching to top scroll roller)
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(shoulderX + 6, shoulderY + 4)
  ctx.quadraticCurveTo(324, shoulderY - 38 + scrollLift * 0.5, upperHandX + 4, upperHandY - 6)
  ctx.lineTo(upperHandX + 6, upperHandY + 14)
  ctx.bezierCurveTo(350, shoulderY + 34, 306, shoulderY + 56, shoulderX - 4, shoulderY + 44)
  ctx.closePath()
  // Openwork cloud medallion in back sleeve
  addFlowerCutout(ctx, 326, shoulderY - 2 + scrollLift * 0.4, 11, 5)
  ctx.fillStyle = HIDE.jadeDeep
  ctx.fill('evenodd')
  ctx.strokeStyle = HIDE.ink
  ctx.lineWidth = 2.1
  ctx.stroke()

  // Gold cuff on back sleeve
  ctx.beginPath()
  ctx.moveTo(upperHandX - 10, upperHandY - 12)
  ctx.lineTo(upperHandX + 5, upperHandY - 7)
  ctx.lineTo(upperHandX + 4, upperHandY + 15)
  ctx.lineTo(upperHandX - 12, upperHandY + 18)
  ctx.closePath()
  ctx.fillStyle = HIDE.saffron
  ctx.fill()
  ctx.strokeStyle = HIDE.ink
  ctx.lineWidth = 1.6
  ctx.stroke()
  ctx.restore()

  // 3. Scholar's boots resting on stage floor
  ctx.save()
  for (const [bx, by] of [
    [224, 654],
    [274, 658],
  ]) {
    ctx.beginPath()
    ctx.moveTo(bx - 18, by - 14)
    ctx.lineTo(bx + 18, by - 10)
    ctx.quadraticCurveTo(bx + 36, by - 8, bx + 40, by + 2)
    ctx.quadraticCurveTo(bx + 36, by + 11, bx + 16, by + 12)
    ctx.lineTo(bx - 20, by + 11)
    ctx.closePath()
    ctx.fillStyle = HIDE.ink
    ctx.fill()
    // Subtle upturned sole line
    ctx.beginPath()
    ctx.moveTo(bx - 19, by + 7)
    ctx.quadraticCurveTo(bx + 16, by + 9, bx + 37, by + 2)
    ctx.strokeStyle = HIDE.parchment
    ctx.lineWidth = 1.6
    ctx.stroke()
  }
  ctx.restore()

  // 4. Lower Robe Skirt (下裳) with rich carved openwork
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(hipX - 42, hipY - 8)
  ctx.lineTo(hipX + 46, hipY - 8)
  ctx.bezierCurveTo(hipX + 68, 535, hipX + 76, 598, hipX + 82, 646)
  ctx.quadraticCurveTo(hipX + 12, 656, hipX - 78, 644)
  ctx.bezierCurveTo(hipX - 68, 592, hipX - 56, 526, hipX - 42, hipY - 8)
  ctx.closePath()
  // Openwork plum-blossom & lattice cutouts across lower skirt
  addFlowerCutout(ctx, hipX - 24, 542, 13, 5)
  addFlowerCutout(ctx, hipX + 26, 558, 14, 5)
  addFlowerCutout(ctx, hipX - 36, 608, 12, 5)
  addFlowerCutout(ctx, hipX + 18, 614, 13, 5)
  addDiamondCutout(ctx, hipX - 6, 582, 7, 11)
  addDiamondCutout(ctx, hipX + 48, 604, 6, 10)
  ctx.fillStyle = HIDE.jade
  ctx.fill('evenodd')
  ctx.strokeStyle = HIDE.ink
  ctx.lineWidth = 2.4
  ctx.stroke()

  // Inner crimson under-robe panel peek (layered multiply dye!)
  ctx.beginPath()
  ctx.moveTo(hipX - 10, hipY + 2)
  ctx.lineTo(hipX + 22, hipY + 2)
  ctx.lineTo(hipX + 34, 646)
  ctx.lineTo(hipX - 18, 646)
  ctx.closePath()
  addTeardropCutout(ctx, hipX + 5, 524, 6, 11)
  addTeardropCutout(ctx, hipX + 7, 572, 6, 11)
  addTeardropCutout(ctx, hipX + 9, 618, 6, 11)
  ctx.fillStyle = HIDE.crimson
  ctx.fill('evenodd')
  ctx.strokeStyle = HIDE.ink
  ctx.lineWidth = 1.6
  ctx.stroke()

  // Saffron-gold hem brocade strip
  ctx.beginPath()
  ctx.moveTo(hipX - 77, 632)
  ctx.quadraticCurveTo(hipX + 12, 643, hipX + 81, 634)
  ctx.lineTo(hipX + 82, 646)
  ctx.quadraticCurveTo(hipX + 12, 656, hipX - 78, 644)
  ctx.closePath()
  ctx.fillStyle = HIDE.saffron
  ctx.fill()
  ctx.strokeStyle = HIDE.ink
  ctx.lineWidth = 1.6
  ctx.stroke()
  ctx.restore()

  // 5. Upper Torso / Bodice (上衣), Cloud Collar (云肩) & Jade Sash Pendant (玉佩)
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(neckX - 24, neckY + 12)
  ctx.quadraticCurveTo(neckX + 4, neckY + 2, neckX + 30, neckY + 14)
  ctx.bezierCurveTo(shoulderX + 46, shoulderY + 48, hipX + 48, hipY - 40, hipX + 44, hipY - 2)
  ctx.lineTo(hipX - 42, hipY - 2)
  ctx.bezierCurveTo(hipX - 46, hipY - 46, shoulderX - 44, shoulderY + 40, neckX - 24, neckY + 12)
  ctx.closePath()
  // Openwork chest medallion & floral eyelets
  addFlowerCutout(ctx, shoulderX - 2, shoulderY + 62, 13, 6)
  addDiamondCutout(ctx, shoulderX - 26, shoulderY + 94, 5.5, 9)
  addDiamondCutout(ctx, shoulderX + 22, shoulderY + 94, 5.5, 9)
  ctx.fillStyle = HIDE.jade
  ctx.fill('evenodd')
  ctx.strokeStyle = HIDE.ink
  ctx.lineWidth = 2.4
  ctx.stroke()

  // Diagonal right-crossing scholar's lapel (右衽) in crimson & saffron
  ctx.beginPath()
  ctx.moveTo(neckX - 14, neckY + 14)
  ctx.lineTo(shoulderX + 32, shoulderY + 56)
  ctx.lineTo(shoulderX + 24, shoulderY + 68)
  ctx.lineTo(neckX - 22, neckY + 24)
  ctx.closePath()
  ctx.fillStyle = HIDE.crimson
  ctx.fill()
  ctx.strokeStyle = HIDE.ink
  ctx.lineWidth = 1.6
  ctx.stroke()

  // Ornate scalloped Cloud Collar (云肩) in saffron-gold with pierced petals
  ctx.beginPath()
  ctx.moveTo(neckX - 24, neckY + 12)
  ctx.quadraticCurveTo(neckX + 4, neckY + 4, neckX + 30, neckY + 14)
  ctx.quadraticCurveTo(shoulderX + 44, shoulderY + 24, shoulderX + 30, shoulderY + 38)
  ctx.quadraticCurveTo(shoulderX + 14, shoulderY + 28, shoulderX + 2, shoulderY + 44)
  ctx.quadraticCurveTo(shoulderX - 14, shoulderY + 28, shoulderX - 32, shoulderY + 38)
  ctx.quadraticCurveTo(shoulderX - 42, shoulderY + 22, neckX - 24, neckY + 12)
  ctx.closePath()
  addTeardropCutout(ctx, shoulderX + 2, shoulderY + 24, 4.5, 7.5)
  addTeardropCutout(ctx, shoulderX - 18, shoulderY + 20, 4, 6.5)
  addTeardropCutout(ctx, shoulderX + 21, shoulderY + 20, 4, 6.5)
  ctx.fillStyle = HIDE.saffron
  ctx.fill('evenodd')
  ctx.strokeStyle = HIDE.ink
  ctx.lineWidth = 1.8
  ctx.stroke()

  // Crimson waist sash belt & swaying jade pendant tassel
  ctx.beginPath()
  addRoundedRect(ctx, hipX - 46, hipY - 14, 92, 18, 5)
  ctx.fillStyle = HIDE.crimson
  ctx.fill()
  ctx.strokeStyle = HIDE.ink
  ctx.lineWidth = 2
  ctx.stroke()

  // Central gold belt buckle
  ctx.beginPath()
  addRoundedRect(ctx, hipX - 11, hipY - 16, 22, 22, 4)
  addDiamondCutout(ctx, hipX, hipY - 5, 4.2, 5.5)
  ctx.fillStyle = HIDE.saffronBright
  ctx.fill('evenodd')
  ctx.strokeStyle = HIDE.ink
  ctx.lineWidth = 1.6
  ctx.stroke()

  // Hanging swinging sash ribbon + jade pendant
  ctx.save()
  ctx.translate(hipX + 18, hipY + 2)
  ctx.rotate(sashSway)
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.quadraticCurveTo(8, 42, 4, 94)
  ctx.lineTo(-9, 88)
  ctx.quadraticCurveTo(-4, 40, -10, 0)
  ctx.closePath()
  ctx.fillStyle = HIDE.saffron
  ctx.fill()
  ctx.strokeStyle = HIDE.ink
  ctx.lineWidth = 1.5
  ctx.stroke()
  // Jade medallion on sash
  ctx.beginPath()
  ctx.arc(-2, 46, 9.5, 0, Math.PI * 2)
  ctx.moveTo(-2 + 3.2, 46)
  ctx.arc(-2, 46, 3.2, 0, Math.PI * 2)
  ctx.fillStyle = HIDE.jadeBright
  ctx.fill('evenodd')
  ctx.strokeStyle = HIDE.ink
  ctx.lineWidth = 1.4
  ctx.stroke()
  ctx.restore()
  ctx.restore()

  // 6. Scholar's Head — Authentic "Open Face" (空脸) & Song Futou Headdress (幞头)
  ctx.save()
  ctx.translate(neckX + 2, neckY + 4)
  ctx.rotate(headNod - minuteFlourish * 0.05)

  // Open neck contour lines connecting smoothly from jaw into collar
  ctx.beginPath()
  ctx.moveTo(-10, -10)
  ctx.quadraticCurveTo(-11, 0, -12, 12)
  ctx.moveTo(10, -2)
  ctx.quadraticCurveTo(12, 4, 14, 12)
  ctx.strokeStyle = HIDE.ink
  ctx.lineWidth = 2.4
  ctx.lineCap = 'round'
  ctx.stroke()

  // OPEN FACE PROFILE (cut away inside so the warm oil lamp shines straight through!)
  ctx.beginPath()
  // Crown / forehead down to nose bridge
  ctx.moveTo(-2, -62)
  ctx.quadraticCurveTo(18, -56, 22, -41)
  // Delicate straight nose
  ctx.lineTo(31, -24)
  ctx.quadraticCurveTo(32, -20, 26, -19)
  // Upper & lower lips
  ctx.lineTo(27, -15)
  ctx.quadraticCurveTo(24, -13, 27, -10)
  // Poised chin & jawline back to ear
  ctx.quadraticCurveTo(24, -2, 12, -1)
  ctx.quadraticCurveTo(-6, -2, -14, -16)
  // Ear contour & back hairline
  ctx.quadraticCurveTo(-22, -26, -18, -42)
  ctx.quadraticCurveTo(-15, -56, -2, -62)
  ctx.closePath()
  ctx.strokeStyle = HIDE.ink
  ctx.lineWidth = 2.9
  ctx.lineJoin = 'round'
  ctx.stroke()

  // Open-cut facial features (delicate ink contours only — pure backlit glow inside!)
  // Graceful arched eyebrow
  ctx.beginPath()
  ctx.moveTo(4, -40)
  ctx.quadraticCurveTo(14, -45, 22, -39)
  ctx.strokeStyle = HIDE.ink
  ctx.lineWidth = 2.0
  ctx.lineCap = 'round'
  ctx.stroke()

  // Classic phoenix-eye outline (丹凤眼)
  ctx.beginPath()
  ctx.moveTo(6, -32)
  ctx.quadraticCurveTo(14, -36, 21, -32)
  ctx.quadraticCurveTo(14, -28.5, 6, -32)
  ctx.closePath()
  ctx.strokeStyle = HIDE.ink
  ctx.lineWidth = 1.7
  ctx.stroke()
  // Tiny pupil dot
  ctx.beginPath()
  ctx.arc(15.5, -32, 2.0, 0, Math.PI * 2)
  ctx.fillStyle = HIDE.ink
  ctx.fill()

  // Subtle smile line & ear curl
  ctx.beginPath()
  ctx.moveTo(19, -13.5)
  ctx.quadraticCurveTo(23, -13, 26, -13.5)
  ctx.strokeStyle = HIDE.ink
  ctx.lineWidth = 1.5
  ctx.stroke()

  ctx.beginPath()
  ctx.arc(-13, -27, 4.5, 0.8, Math.PI * 1.45)
  ctx.strokeStyle = HIDE.ink
  ctx.lineWidth = 1.6
  ctx.stroke()

  // Hair bun / sideburn shadow accent behind ear
  ctx.beginPath()
  ctx.moveTo(-22, -46)
  ctx.quadraticCurveTo(-30, -24, -18, -6)
  ctx.quadraticCurveTo(-10, -14, -14, -34)
  ctx.closePath()
  ctx.fillStyle = HIDE.ink
  ctx.fill()

  // Song Scholar's Cap / Futou (幞头) with pierced openwork & trailing wing fins
  // Trailing translucent cap wings behind head
  ctx.beginPath()
  ctx.moveTo(-24, -66)
  ctx.bezierCurveTo(-56, -78, -82, -70, -96, -50)
  ctx.bezierCurveTo(-76, -54, -54, -56, -26, -54)
  ctx.closePath()
  addTeardropCutout(ctx, -56, -63, 9, 3.8)
  ctx.fillStyle = HIDE.indigo
  ctx.fill('evenodd')
  ctx.strokeStyle = HIDE.ink
  ctx.lineWidth = 1.8
  ctx.stroke()

  // Second lower flutter ribbon from cap
  ctx.beginPath()
  ctx.moveTo(-24, -52)
  ctx.bezierCurveTo(-52, -42, -74, -22, -84, 6)
  ctx.bezierCurveTo(-68, -8, -46, -24, -20, -40)
  ctx.closePath()
  ctx.fillStyle = HIDE.saffron
  ctx.fill()
  ctx.strokeStyle = HIDE.ink
  ctx.lineWidth = 1.5
  ctx.stroke()

  // Main Futou crown body (deep indigo-black & openwork jewel forehead badge)
  ctx.beginPath()
  ctx.moveTo(-28, -44)
  ctx.bezierCurveTo(-34, -74, -26, -98, -6, -104)
  ctx.bezierCurveTo(10, -108, 16, -94, 18, -80)
  ctx.lineTo(26, -66)
  ctx.quadraticCurveTo(22, -52, 8, -54)
  ctx.quadraticCurveTo(-10, -56, -28, -44)
  ctx.closePath()
  addFlowerCutout(ctx, -8, -78, 9.5, 5)
  addDiamondCutout(ctx, -18, -58, 4.5, 6.5)
  ctx.fillStyle = HIDE.indigoDeep
  ctx.fill('evenodd')
  ctx.strokeStyle = HIDE.ink
  ctx.lineWidth = 2.2
  ctx.stroke()

  // Crimson forehead jewel medallion & tiny finial tassel
  ctx.beginPath()
  ctx.ellipse(14, -64, 6.5, 9, -0.25, 0, Math.PI * 2)
  ctx.fillStyle = HIDE.crimson
  ctx.fill()
  ctx.strokeStyle = HIDE.ink
  ctx.lineWidth = 1.5
  ctx.stroke()

  ctx.beginPath()
  ctx.arc(14, -64, 2.4, 0, Math.PI * 2)
  ctx.fillStyle = HIDE.saffronBright
  ctx.fill()

  ctx.restore() // end head

  // 7. THE TIME SCROLL (卷轴) — 24-hour clock: HH on upper line, MM on lower line
  ctx.save()
  ctx.translate(scrollCX, scrollCY)
  const scrollTilt = reducedMotion ? 0 : Math.sin(tSec * 0.85) * 0.008
  ctx.rotate(scrollTilt)

  const hw = scrollW * 0.5
  const hh = scrollH * 0.5

  // Top hanging silk scroll cord (挂绳) above top roller
  ctx.beginPath()
  ctx.moveTo(-hw + 32, -hh - 5)
  ctx.quadraticCurveTo(0, -hh - 26, hw - 32, -hh - 5)
  ctx.strokeStyle = HIDE.crimsonDeep
  ctx.lineWidth = 1.8
  ctx.stroke()

  // Top & bottom brocade silk mounting borders (绫边)
  const brocadeH = 26
  for (const by of [-hh, hh - brocadeH]) {
    ctx.beginPath()
    ctx.rect(-hw, by, scrollW, brocadeH)
    // Tiny pierced key-fret diamond eyelets along brocade strip
    for (let dx = -hw + 22; dx <= hw - 22; dx += 24) {
      addDiamondCutout(ctx, dx, by + brocadeH * 0.5, 4.5, 4.5)
    }
    ctx.fillStyle = HIDE.saffron
    ctx.fill('evenodd')
    ctx.strokeStyle = HIDE.ink
    ctx.lineWidth = 1.8
    ctx.stroke()
  }

  // Luminous translucent parchment scroll body
  ctx.beginPath()
  ctx.rect(-hw, -hh + brocadeH, scrollW, scrollH - brocadeH * 2)
  ctx.fillStyle = HIDE.parchmentLight
  ctx.fill()
  ctx.strokeStyle = HIDE.ink
  ctx.lineWidth = 2.2
  ctx.stroke()

  // Inner fine cinnabar-crimson silk border lines
  ctx.strokeStyle = HIDE.crimson
  ctx.lineWidth = 1.6
  ctx.strokeRect(-hw + 9, -hh + brocadeH + 8, scrollW - 18, scrollH - brocadeH * 2 - 16)

  // Wooden scroll rollers (top & bottom) protruding past edges with jade/amber end knobs
  for (const ry of [-hh, hh]) {
    // End knobs (轴头)
    for (const side of [-1, 1]) {
      ctx.beginPath()
      addRoundedRect(ctx, side * (hw + 6) - 8, ry - 7, 16, 14, 5)
      ctx.fillStyle = HIDE.crimsonDeep
      ctx.fill()
      ctx.strokeStyle = HIDE.ink
      ctx.lineWidth = 1.6
      ctx.stroke()
    }
    // Main lacquered roller rod
    ctx.beginPath()
    addRoundedRect(ctx, -hw - 8, ry - 5.5, scrollW + 16, 11, 4)
    ctx.fillStyle = HIDE.ink
    ctx.fill()
    // Subtle gold highlight band on roller
    ctx.fillStyle = HIDE.saffron
    ctx.fillRect(-hw + 4, ry - 1.5, scrollW - 8, 2.2)
  }

  // Delicate center horizontal divider motif between Hours (upper) and Minutes (lower)
  ctx.strokeStyle = HIDE.crimson
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(-hw + 26, 0)
  ctx.lineTo(-10, 0)
  ctx.moveTo(10, 0)
  ctx.lineTo(hw - 26, 0)
  ctx.stroke()

  ctx.beginPath()
  ctx.moveTo(0, -5.5)
  ctx.lineTo(5.5, 0)
  ctx.lineTo(0, 5.5)
  ctx.lineTo(-5.5, 0)
  ctx.closePath()
  ctx.fillStyle = HIDE.crimson
  ctx.fill()

  // Tiny traditional vermilion scholar's seal stamp (印章) in lower-left margin
  ctx.save()
  ctx.translate(-hw + 22, hh - brocadeH - 24)
  ctx.fillStyle = HIDE.crimson
  ctx.fillRect(-7, -7, 14, 14)
  ctx.strokeStyle = HIDE.parchmentLight
  ctx.lineWidth = 1.2
  ctx.strokeRect(-4.5, -4.5, 9, 9)
  ctx.beginPath()
  ctx.moveTo(0, -4.5)
  ctx.lineTo(0, 4.5)
  ctx.moveTo(-4.5, 0)
  ctx.lineTo(4.5, 0)
  ctx.stroke()
  ctx.restore()

  // Time numerals: HH on upper line, MM on lower line (honours 24h or 12h with AM/PM seal!)
  const displayHour = use24h ? hours24 : hours24 % 12 || 12
  const period = use24h ? null : hours24 >= 12 ? 'PM' : 'AM'
  const hhStr = pad2(displayHour)
  const mmStr = pad2(minutes)

  // Classical hollow vermilion AM/PM scholar's seal (朱文印) in upper-right margin when 12-hour mode is active
  if (period) {
    ctx.save()
    ctx.translate(hw - 25, -hh + brocadeH + 19)
    ctx.strokeStyle = HIDE.crimson
    ctx.lineWidth = 1.6
    ctx.strokeRect(-12, -8, 24, 16)
    ctx.fillStyle = HIDE.crimson
    ctx.font = '700 10.5px "JetBrains Mono", "SF Mono", Menlo, monospace'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(period, 0, 0.5)
    ctx.restore()
  }

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font =
    '700 94px "Iowan Old Style", "Palatino Linotype", "Book Antiqua", Georgia, "Songti SC", "Noto Serif SC", serif'

  // Subtle minute-turn ink settle
  const minuteAlpha =
    !reducedMotion && seconds === 0 && subSec < 0.25
      ? 0.55 + 0.45 * easeOutCubic(subSec / 0.25)
      : 1

  ctx.fillStyle = HIDE.ink
  ctx.fillText(hhStr, 0, period ? -52 : -56)

  ctx.save()
  ctx.globalAlpha = minuteAlpha
  ctx.fillStyle = HIDE.ink
  ctx.fillText(mmStr, 0, 58)
  ctx.restore()

  ctx.restore() // end scroll

  // 8. Front Arm, Foreground Wide Sleeve & Hands Gripping Rollers
  // Upper hand fingers wrapping over left end of top roller
  ctx.save()
  ctx.beginPath()
  ctx.ellipse(upperHandX + 10, upperHandY + 1, 11, 7.5, -0.15, 0, Math.PI * 2)
  ctx.fillStyle = HIDE.parchment
  ctx.fill()
  ctx.strokeStyle = HIDE.ink
  ctx.lineWidth = 2
  ctx.stroke()
  ctx.restore()

  // Foreground arm (articulated shoulder -> elbow -> wrist holding bottom roller)
  const elbowX = 294
  const elbowY = 468 + breathe * 0.5
  ctx.save()
  // Upper foreground sleeve
  ctx.beginPath()
  ctx.moveTo(shoulderX - 18, shoulderY + 18)
  ctx.quadraticCurveTo(shoulderX + 20, shoulderY + 12, elbowX + 18, elbowY - 22)
  ctx.quadraticCurveTo(elbowX + 10, elbowY + 26, elbowX - 36, elbowY + 28)
  ctx.bezierCurveTo(shoulderX - 38, shoulderY + 98, shoulderX - 36, shoulderY + 56, shoulderX - 18, shoulderY + 18)
  ctx.closePath()
  addFlowerCutout(ctx, shoulderX - 2, shoulderY + 76, 11, 5)
  ctx.fillStyle = HIDE.jadeBright
  ctx.fill('evenodd')
  ctx.strokeStyle = HIDE.ink
  ctx.lineWidth = 2.2
  ctx.stroke()

  // Forearm wide sleeve sweeping forward to bottom scroll roller
  ctx.beginPath()
  ctx.moveTo(elbowX - 8, elbowY - 18)
  ctx.quadraticCurveTo(340, elbowY + 18, lowerHandX + 4, lowerHandY - 8)
  ctx.lineTo(lowerHandX + 4, lowerHandY + 12)
  ctx.bezierCurveTo(352, lowerHandY + 46, 304, elbowY + 54, elbowX - 18, elbowY + 20)
  ctx.closePath()
  addFlowerCutout(ctx, 336, elbowY + 50, 10, 5)
  ctx.fillStyle = HIDE.jade
  ctx.fill('evenodd')
  ctx.strokeStyle = HIDE.ink
  ctx.lineWidth = 2.2
  ctx.stroke()

  // Crimson inner sleeve lining peek (袖里) for authentic layered Tang/Song piying colour harmony
  ctx.beginPath()
  ctx.moveTo(elbowX - 6, elbowY + 14)
  ctx.bezierCurveTo(318, elbowY + 52, 354, lowerHandY + 42, lowerHandX - 4, lowerHandY + 12)
  ctx.quadraticCurveTo(334, lowerHandY + 24, elbowX - 16, elbowY + 20)
  ctx.closePath()
  ctx.fillStyle = HIDE.crimson
  ctx.fill()
  ctx.strokeStyle = HIDE.ink
  ctx.lineWidth = 1.4
  ctx.stroke()

  // Saffron brocade cuff at wrist
  ctx.beginPath()
  ctx.moveTo(lowerHandX - 12, lowerHandY - 12)
  ctx.lineTo(lowerHandX + 4, lowerHandY - 8)
  ctx.lineTo(lowerHandX + 4, lowerHandY + 14)
  ctx.lineTo(lowerHandX - 12, lowerHandY + 18)
  ctx.closePath()
  ctx.fillStyle = HIDE.saffron
  ctx.fill()
  ctx.strokeStyle = HIDE.ink
  ctx.lineWidth = 1.6
  ctx.stroke()

  // Lower hand gripping bottom roller
  ctx.beginPath()
  ctx.ellipse(lowerHandX + 10, lowerHandY + 2, 11.5, 7.5, 0.12, 0, Math.PI * 2)
  ctx.fillStyle = HIDE.parchment
  ctx.fill()
  ctx.strokeStyle = HIDE.ink
  ctx.lineWidth = 2
  ctx.stroke()
  ctx.restore()

  // Authentic shadow-puppet pin joints (neck, shoulder, elbow, wrists)
  drawJointPin(ctx, neckX + 1, neckY + 8, 3.2)
  drawJointPin(ctx, shoulderX - 4, shoulderY + 24, 3.4)
  drawJointPin(ctx, elbowX - 4, elbowY + 2, 3.2)
  drawJointPin(ctx, upperHandX - 2, upperHandY + 2, 2.6)
  drawJointPin(ctx, lowerHandX - 2, lowerHandY + 2, 2.6)

  ctx.restore()
}

function drawGongAndStand(
  ctx: CanvasRenderingContext2D,
  seconds: number,
  subSec: number,
  showSeconds: boolean,
  reducedMotion: boolean,
): void {
  const isTen = seconds > 0 && seconds % 10 === 0
  const isMinute = seconds === 0
  const shouldRing = showSeconds || isMinute
  const ampScale = isMinute ? 1.35 : isTen ? 1.18 : 1.0

  // Gong pendulum swing triggered at strike (f = 0.04) — every second when showSeconds is on, or on minute turn when off
  let swingAngle = 0
  let rippleT = -1
  if (!reducedMotion && shouldRing && subSec >= 0.04) {
    const dt = subSec - 0.04
    // Positive angle in Canvas 2D (+Y down) swings the hanging gong leftward away from the crane's strike
    swingAngle = 0.145 * ampScale * Math.exp(-5.4 * dt) * Math.sin(19.5 * dt)
    if (dt < 0.72) {
      rippleT = dt / 0.72
    }
  }

  ctx.save()

  // 1. Carved Gong Arch Frame (雕花锣架)
  const leftPostX = GONG_PIVOT_X - 88
  const rightPostX = GONG_PIVOT_X + 88
  const floorY = 664
  const beamY = 266

  // Two carved upright posts
  for (const px of [leftPostX, rightPostX]) {
    ctx.beginPath()
    addRoundedRect(ctx, px - 6, beamY + 4, 12, floorY - beamY - 4, 3)
    ctx.fillStyle = HIDE.crimsonDeep
    ctx.fill()
    ctx.strokeStyle = HIDE.ink
    ctx.lineWidth = 2
    ctx.stroke()

    // Scrolling cloud-foot base
    ctx.beginPath()
    ctx.moveTo(px - 22, floorY)
    ctx.quadraticCurveTo(px - 20, floorY - 18, px - 6, floorY - 18)
    ctx.lineTo(px + 6, floorY - 18)
    ctx.quadraticCurveTo(px + 20, floorY - 18, px + 22, floorY)
    ctx.closePath()
    ctx.fillStyle = HIDE.ink
    ctx.fill()
  }

  // Carved arched crossbeam with upturned dragon/cloud finials & openwork
  ctx.beginPath()
  ctx.moveTo(leftPostX - 34, beamY - 10)
  ctx.quadraticCurveTo(leftPostX - 24, beamY - 26, leftPostX - 8, beamY - 14)
  ctx.quadraticCurveTo(GONG_PIVOT_X, beamY - 30, rightPostX + 8, beamY - 14)
  ctx.quadraticCurveTo(rightPostX + 24, beamY - 26, rightPostX + 34, beamY - 10)
  ctx.quadraticCurveTo(rightPostX + 20, beamY + 8, rightPostX + 4, beamY + 8)
  ctx.lineTo(leftPostX - 4, beamY + 8)
  ctx.quadraticCurveTo(leftPostX - 20, beamY + 8, leftPostX - 34, beamY - 10)
  ctx.closePath()
  addDiamondCutout(ctx, GONG_PIVOT_X, beamY - 7, 10, 5.5)
  addDiamondCutout(ctx, GONG_PIVOT_X - 44, beamY - 4, 7, 4)
  addDiamondCutout(ctx, GONG_PIVOT_X + 44, beamY - 4, 7, 4)
  ctx.fillStyle = HIDE.crimson
  ctx.fill('evenodd')
  ctx.strokeStyle = HIDE.ink
  ctx.lineWidth = 2.2
  ctx.stroke()

  // Carved corner scroll brackets under crossbeam + sympathetic swaying crimson silk tassels
  for (const side of [-1, 1]) {
    const bx = side < 0 ? leftPostX + 6 : rightPostX - 6
    ctx.beginPath()
    ctx.moveTo(bx, beamY + 8)
    ctx.lineTo(bx - side * 26, beamY + 8)
    ctx.quadraticCurveTo(bx - side * 8, beamY + 16, bx, beamY + 34)
    ctx.closePath()
    ctx.fillStyle = HIDE.saffron
    ctx.fill()
    ctx.strokeStyle = HIDE.ink
    ctx.lineWidth = 1.6
    ctx.stroke()

    // Hanging crimson silk tassel from outer finial, swaying sympathetically with gong strike!
    const finialX = side < 0 ? leftPostX - 24 : rightPostX + 24
    const finialY = beamY - 2
    ctx.save()
    ctx.translate(finialX, finialY)
    ctx.rotate(swingAngle * 0.72 * side + (reducedMotion ? 0 : Math.sin(subSec * Math.PI * 2) * 0.02))
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(0, 22)
    ctx.strokeStyle = HIDE.crimsonDeep
    ctx.lineWidth = 1.8
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(0, 20, 3.2, 0, Math.PI * 2)
    ctx.fillStyle = HIDE.saffronBright
    ctx.fill()
    ctx.beginPath()
    ctx.moveTo(0, 22)
    ctx.lineTo(-5.5, 44)
    ctx.lineTo(5.5, 44)
    ctx.closePath()
    ctx.fillStyle = HIDE.crimson
    ctx.fill()
    ctx.strokeStyle = HIDE.inkSoft
    ctx.lineWidth = 1.1
    ctx.stroke()
    ctx.restore()
  }

  // Low decorative crossbar linking posts near bottom
  ctx.beginPath()
  ctx.rect(leftPostX + 6, 616, rightPostX - leftPostX - 12, 10)
  ctx.fillStyle = HIDE.crimsonDeep
  ctx.fill()
  ctx.strokeStyle = HIDE.ink
  ctx.lineWidth = 1.6
  ctx.stroke()

  // 2. Swinging Suspended Bronze Gong
  ctx.save()
  ctx.translate(GONG_PIVOT_X, GONG_PIVOT_Y)
  ctx.rotate(swingAngle)

  const gongLocalY = GONG_REST_Y - GONG_PIVOT_Y

  // Two silk suspension cords from crossbeam to gong eyelets
  ctx.strokeStyle = HIDE.ink
  ctx.lineWidth = 2.2
  ctx.beginPath()
  ctx.moveTo(-26, 0)
  ctx.lineTo(-22, gongLocalY - GONG_RADIUS + 6)
  ctx.moveTo(26, 0)
  ctx.lineTo(22, gongLocalY - GONG_RADIUS + 6)
  ctx.stroke()

  // Crimson silk knots at top of cords
  for (const kx of [-26, 26]) {
    ctx.beginPath()
    ctx.arc(kx, 2, 4.2, 0, Math.PI * 2)
    ctx.fillStyle = HIDE.crimson
    ctx.fill()
  }

  // Outer gong body (luminous burnished saffron-gold with fine openwork border dots)
  ctx.beginPath()
  ctx.arc(0, gongLocalY, GONG_RADIUS, 0, Math.PI * 2)
  // Twelve tiny pierced sunburst eyelets around the outer gong rim
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI * 2) / 12
    const ex = Math.cos(a) * (GONG_RADIUS - 11)
    const ey = gongLocalY + Math.sin(a) * (GONG_RADIUS - 11)
    ctx.moveTo(ex + 2.4, ey)
    ctx.arc(ex, ey, 2.4, 0, Math.PI * 2)
  }
  ctx.fillStyle = HIDE.saffron
  ctx.fill('evenodd')
  ctx.strokeStyle = HIDE.ink
  ctx.lineWidth = 3.0
  ctx.stroke()

  // Concentric hammered bronze rings
  ctx.beginPath()
  ctx.arc(0, gongLocalY, GONG_RADIUS - 18, 0, Math.PI * 2)
  ctx.strokeStyle = HIDE.amberDeep
  ctx.lineWidth = 2.2
  ctx.stroke()

  ctx.beginPath()
  ctx.arc(0, gongLocalY, GONG_RADIUS - 32, 0, Math.PI * 2)
  ctx.strokeStyle = HIDE.amberDeep
  ctx.lineWidth = 1.4
  ctx.stroke()

  // Central struck boss (锣心)
  ctx.beginPath()
  ctx.arc(0, gongLocalY, 17, 0, Math.PI * 2)
  ctx.fillStyle = HIDE.crimson
  ctx.fill()
  ctx.strokeStyle = HIDE.ink
  ctx.lineWidth = 2.2
  ctx.stroke()

  ctx.beginPath()
  ctx.arc(0, gongLocalY, 7.5, 0, Math.PI * 2)
  ctx.fillStyle = HIDE.saffronBright
  ctx.fill()

  ctx.restore() // end swinging gong

  // 3. Translucent Acoustic Resonance Ripples radiating softly from gong boss
  if (rippleT >= 0) {
    const gongBossX = GONG_PIVOT_X - Math.sin(swingAngle) * (GONG_REST_Y - GONG_PIVOT_Y)
    const gongBossY = GONG_PIVOT_Y + Math.cos(swingAngle) * (GONG_REST_Y - GONG_PIVOT_Y)
    for (let ring = 0; ring < 2; ring++) {
      const rt = clamp01(rippleT - ring * 0.16)
      if (rt <= 0) continue
      const r = 20 + easeOutCubic(rt) * (92 * ampScale)
      const alpha = (1 - rt) * (1 - rt) * (ring === 0 ? 0.55 : 0.34)
      ctx.beginPath()
      ctx.arc(gongBossX, gongBossY, r, 0, Math.PI * 2)
      ctx.strokeStyle = `rgba(196, 108, 22, ${alpha.toFixed(3)})`
      ctx.lineWidth = 2.4 - rt * 1.4
      ctx.stroke()
    }
  }

  ctx.restore()
}

function drawCranePuppet(
  ctx: CanvasRenderingContext2D,
  seconds: number,
  subSec: number,
  tSec: number,
  showSeconds: boolean,
  reducedMotion: boolean,
): void {
  // When showSeconds is off, crane rests serenely and only prepares/strikes on the turn of each minute!
  let strikeEnv = 0
  if (!reducedMotion) {
    if (showSeconds) {
      strikeEnv = getCraneStrikeEnvelope(subSec)
    } else if (seconds === 59 && subSec >= 0.82) {
      strikeEnv = getCraneStrikeEnvelope(subSec)
    } else if (seconds === 0 && subSec < 0.42) {
      strikeEnv = getCraneStrikeEnvelope(subSec)
    }
  }
  const breathe = reducedMotion ? 0 : Math.sin(tSec * 1.65 + 1.2) * 1.8

  // Smooth crane lean & kinematic neck angles calibrated so beak tip hits gong boss (728, 412) at strikeEnv = 1
  let leanX: number
  let leanY: number
  let theta1Deg: number // lower neck angle (from +X, negative = up-left)
  let theta2Deg: number // upper neck angle
  let theta3Deg: number // head+beak pointing angle (+162 = down-left toward gong)
  let wingLift: number

  if (strikeEnv >= 0) {
    leanX = lerp(0, -12, strikeEnv)
    leanY = lerp(0, -4, strikeEnv)
    theta1Deg = lerp(-104, -128, strikeEnv)
    theta2Deg = lerp(-136, -174, strikeEnv)
    theta3Deg = lerp(166, 162, strikeEnv)
    wingLift = lerp(0, -0.14, Math.sin(strikeEnv * Math.PI))
  } else {
    const coil = -strikeEnv / 0.42
    leanX = lerp(0, 8, coil)
    leanY = lerp(0, 2, coil)
    theta1Deg = lerp(-104, -90, coil)
    theta2Deg = lerp(-136, -118, coil)
    theta3Deg = lerp(166, 155, coil)
    wingLift = lerp(0, 0.22, coil)
  }

  const baseX = 898 + leanX
  const baseY = 466 + leanY + breathe
  const hipX = 948 + leanX * 0.75
  const hipY = 508 + leanY * 0.5 + breathe * 0.6

  const L1 = 76
  const L2 = 64
  const L3 = 50

  const r1 = (theta1Deg * Math.PI) / 180
  const r2 = (theta2Deg * Math.PI) / 180
  const r3 = (theta3Deg * Math.PI) / 180

  const midNeckX = baseX + Math.cos(r1) * L1
  const midNeckY = baseY + Math.sin(r1) * L1
  const headX = midNeckX + Math.cos(r2) * L2
  const headY = midNeckY + Math.sin(r2) * L2
  const beakTipX = headX + Math.cos(r3) * L3
  const beakTipY = headY + Math.sin(r3) * L3

  ctx.save()

  // 1. Control rods descending from crane's mid-neck and body/wing joints
  drawControlRod(ctx, midNeckX, midNeckY, midNeckX - 24, 0.85)
  drawControlRod(ctx, hipX + 6, hipY + 8, hipX + 24, 0.82)

  // 2. Slender jointed crane legs standing on scholar's rock
  const drawCraneLeg = (
    footX: number,
    footY: number,
    kneeX: number,
    kneeY: number,
    isFront: boolean,
  ) => {
    ctx.save()
    ctx.strokeStyle = isFront ? HIDE.ink : HIDE.indigoDeep
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    // Upper thigh & lower shin
    ctx.lineWidth = isFront ? 5.2 : 4.4
    ctx.beginPath()
    ctx.moveTo(hipX - (isFront ? 6 : 16), hipY + 6)
    ctx.lineTo(kneeX, kneeY)
    ctx.lineTo(footX, footY)
    ctx.stroke()

    // Poised claws gripping rock
    ctx.lineWidth = 3.2
    ctx.beginPath()
    ctx.moveTo(footX, footY)
    ctx.lineTo(footX - 18, footY + 3)
    ctx.moveTo(footX, footY)
    ctx.lineTo(footX - 10, footY + 7)
    ctx.moveTo(footX, footY)
    ctx.lineTo(footX + 12, footY + 4)
    ctx.stroke()

    drawJointPin(ctx, kneeX, kneeY, 2.7)
    ctx.restore()
  }

  // Far leg slightly forward, near leg planted cleanly on rock
  drawCraneLeg(914, 622, 926 + leanX * 0.45, 566, false)
  drawCraneLeg(968, 620, 976 + leanX * 0.4, 564, true)

  // 3. Cascading Tail Plumes (尾羽) in jet-black & deep jade with openwork slits
  ctx.save()
  ctx.translate(hipX + 42, hipY - 12)
  ctx.rotate(-wingLift * 0.45)
  ctx.beginPath()
  ctx.moveTo(-10, -10)
  ctx.bezierCurveTo(38, -22, 74, 4, 88, 52)
  ctx.bezierCurveTo(64, 34, 42, 34, 24, 44)
  ctx.bezierCurveTo(36, 58, 44, 78, 38, 102)
  ctx.bezierCurveTo(18, 76, 4, 58, -14, 36)
  ctx.closePath()
  addTeardropCutout(ctx, 32, 16, 12, 4.5)
  addTeardropCutout(ctx, 18, 44, 10, 4)
  ctx.fillStyle = HIDE.ink
  ctx.fill('evenodd')
  ctx.strokeStyle = HIDE.ink
  ctx.lineWidth = 2
  ctx.stroke()
  ctx.restore()

  // 4. Crane Body / Torso (luminous translucent pale hide with carved feather scales)
  ctx.save()
  ctx.translate(hipX - 10, hipY - 18)
  ctx.rotate(-0.24 + leanX * 0.004)
  ctx.beginPath()
  ctx.moveTo(-66, -12)
  ctx.bezierCurveTo(-48, -46, 22, -46, 62, -16)
  ctx.bezierCurveTo(78, 2, 66, 36, 28, 42)
  ctx.bezierCurveTo(-18, 46, -62, 26, -66, -12)
  ctx.closePath()
  // Openwork feather-scale scallops
  addTeardropCutout(ctx, -18, 2, 11, 5.5)
  addTeardropCutout(ctx, 8, -4, 11, 5.5)
  addTeardropCutout(ctx, 4, 16, 10, 5)
  ctx.fillStyle = HIDE.parchment
  ctx.fill('evenodd')
  ctx.strokeStyle = HIDE.ink
  ctx.lineWidth = 2.6
  ctx.stroke()
  ctx.restore()

  // 4.5 Articulated Secondary Back Wing (opens slightly during anticipation coil!)
  ctx.save()
  ctx.translate(hipX - 26, hipY - 30)
  ctx.rotate(-0.34 - Math.max(0, wingLift) * 1.15)
  ctx.beginPath()
  ctx.moveTo(-10, -4)
  ctx.bezierCurveTo(18, -44, 68, -42, 98, -12)
  ctx.bezierCurveTo(68, 4, 34, 12, -8, 6)
  ctx.closePath()
  addTeardropCutout(ctx, 42, -16, 10, 4)
  ctx.fillStyle = HIDE.jadeDeep
  ctx.fill('evenodd')
  ctx.strokeStyle = HIDE.ink
  ctx.lineWidth = 1.8
  ctx.stroke()
  ctx.restore()

  // 5. Articulated Layered Wing (pinned at shoulder, flutters gently on strike!)
  ctx.save()
  ctx.translate(hipX - 24, hipY - 26)
  ctx.rotate(-0.18 + wingLift)

  // Upper jade-turquoise wing covert
  ctx.beginPath()
  ctx.moveTo(-16, -6)
  ctx.bezierCurveTo(16, -42, 74, -36, 112, -4)
  ctx.bezierCurveTo(84, 18, 42, 26, -12, 16)
  ctx.closePath()
  addFlowerCutout(ctx, 34, -8, 11, 5)
  addTeardropCutout(ctx, 68, -4, 10, 4.5)
  ctx.fillStyle = HIDE.jade
  ctx.fill('evenodd')
  ctx.strokeStyle = HIDE.ink
  ctx.lineWidth = 2.2
  ctx.stroke()

  // Lower saffron-gold & ink-black scalloped primary flight feathers
  ctx.beginPath()
  ctx.moveTo(10, 6)
  ctx.bezierCurveTo(54, -8, 98, -2, 128, 26)
  ctx.quadraticCurveTo(100, 34, 80, 26)
  ctx.quadraticCurveTo(62, 38, 40, 30)
  ctx.quadraticCurveTo(22, 36, 4, 22)
  ctx.closePath()
  addTeardropCutout(ctx, 68, 12, 12, 4)
  ctx.fillStyle = HIDE.saffron
  ctx.fill('evenodd')
  ctx.strokeStyle = HIDE.ink
  ctx.lineWidth = 2.0
  ctx.stroke()

  // Dark flight feather tips
  ctx.beginPath()
  ctx.moveTo(80, 6)
  ctx.quadraticCurveTo(114, 12, 134, 34)
  ctx.quadraticCurveTo(104, 34, 80, 22)
  ctx.closePath()
  ctx.fillStyle = HIDE.ink
  ctx.fill()
  ctx.restore()

  // 6. Two-Segment Articulated S-Curved Crane Neck
  const drawNeckSegment = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    w1: number,
    w2: number,
    stripeWidth: number,
  ) => {
    const dx = x2 - x1
    const dy = y2 - y1
    const len = Math.hypot(dx, dy) || 1
    const nx = -dy / len
    const ny = dx / len

    // Pale luminous neck body
    ctx.beginPath()
    ctx.moveTo(x1 + nx * w1, y1 + ny * w1)
    ctx.lineTo(x2 + nx * w2, y2 + ny * w2)
    ctx.lineTo(x2 - nx * w2, y2 - ny * w2)
    ctx.lineTo(x1 - nx * w1, y1 - ny * w1)
    ctx.closePath()
    ctx.fillStyle = HIDE.parchment
    ctx.fill()
    ctx.strokeStyle = HIDE.ink
    ctx.lineWidth = 2.2
    ctx.stroke()

    // Iconic red-crowned crane black throat stripe along lower/inner edge
    ctx.beginPath()
    ctx.moveTo(x1 - nx * (w1 - stripeWidth), y1 - ny * (w1 - stripeWidth))
    ctx.lineTo(x2 - nx * (w2 - stripeWidth), y2 - ny * (w2 - stripeWidth))
    ctx.lineTo(x2 - nx * w2, y2 - ny * w2)
    ctx.lineTo(x1 - nx * w1, y1 - ny * w1)
    ctx.closePath()
    ctx.fillStyle = HIDE.ink
    ctx.fill()
  }

  drawNeckSegment(baseX, baseY, midNeckX, midNeckY, 13.5, 10.5, 5.5)
  drawNeckSegment(midNeckX, midNeckY, headX, headY, 10.5, 8.8, 4.8)

  // 7. Crane Head, Ruby Crown (丹顶) & Golden Beak (长喙)
  ctx.save()
  ctx.translate(headX, headY)
  ctx.rotate(r3 - Math.PI) // local -X points along beak toward gong!

  // Long slender golden-amber beak pointing to (-L3, 0)
  ctx.beginPath()
  ctx.moveTo(-10, -5.5)
  ctx.lineTo(-L3, 0)
  ctx.lineTo(-10, 5.5)
  ctx.closePath()
  ctx.fillStyle = HIDE.saffronBright
  ctx.fill()
  ctx.strokeStyle = HIDE.ink
  ctx.lineWidth = 2.0
  ctx.stroke()

  // Center beak seam
  ctx.beginPath()
  ctx.moveTo(-12, 0)
  ctx.lineTo(-L3 + 3, 0)
  ctx.strokeStyle = HIDE.inkSoft
  ctx.lineWidth = 1.1
  ctx.stroke()

  // Head silhouette (open pale cheek with ink outline)
  ctx.beginPath()
  ctx.ellipse(2, -1, 16, 12.5, 0.1, 0, Math.PI * 2)
  ctx.fillStyle = HIDE.parchmentLight
  ctx.fill()
  ctx.strokeStyle = HIDE.ink
  ctx.lineWidth = 2.4
  ctx.stroke()

  // Black cheek & throat patch
  ctx.beginPath()
  ctx.moveTo(-10, 4)
  ctx.quadraticCurveTo(2, 13, 16, 6)
  ctx.quadraticCurveTo(8, 2, -10, 4)
  ctx.closePath()
  ctx.fillStyle = HIDE.ink
  ctx.fill()

  // Iconic Red Crown Crest (丹顶)
  ctx.beginPath()
  ctx.ellipse(0, -12, 11, 5.5, -0.1, 0, Math.PI * 2)
  ctx.fillStyle = HIDE.crimson
  ctx.fill()
  ctx.strokeStyle = HIDE.ink
  ctx.lineWidth = 1.6
  ctx.stroke()

  // Crisp open eye ring & pupil
  ctx.beginPath()
  ctx.arc(-4, -3, 3.6, 0, Math.PI * 2)
  ctx.fillStyle = HIDE.ink
  ctx.fill()
  ctx.beginPath()
  ctx.arc(-4.6, -3.5, 1.3, 0, Math.PI * 2)
  ctx.fillStyle = HIDE.parchmentLight
  ctx.fill()

  ctx.restore()

  // Joint articulation pins on crane
  drawJointPin(ctx, baseX, baseY, 3.0)
  drawJointPin(ctx, midNeckX, midNeckY, 2.8)
  drawJointPin(ctx, headX, headY, 2.5)
  drawJointPin(ctx, hipX - 24, hipY - 26, 3.2)

  // Tiny warm spark dot right where beak taps gong boss at exact strike moment
  const activeStrike = showSeconds || seconds === 0
  if (!reducedMotion && activeStrike && subSec >= 0.025 && subSec < 0.095) {
    const flash = 1 - Math.abs(subSec - 0.05) / 0.045
    ctx.beginPath()
    ctx.arc(beakTipX, beakTipY, 4.5 + flash * 5, 0, Math.PI * 2)
    ctx.fillStyle = `rgba(218, 128, 24, ${(clamp01(flash) * 0.45).toFixed(3)})`
    ctx.fill()
  }

  ctx.restore()
}

function drawTheatreFrame(
  ctx: CanvasRenderingContext2D,
  w = STAGE_W,
  h = STAGE_H,
  frameT = FRAME_T,
): void {
  const innerW = w - frameT * 2
  const innerH = h - frameT * 2
  ctx.save()

  // Dark carved wooden proscenium border hugging exact outer edges
  ctx.fillStyle = '#1B110B'
  ctx.fillRect(0, 0, w, frameT)
  ctx.fillRect(0, h - frameT, w, frameT)
  ctx.fillRect(0, frameT, frameT, innerH)
  ctx.fillRect(w - frameT, frameT, frameT, innerH)

  // Outer carved mahogany trim line
  const outerInset = Math.max(4, Math.round(frameT * 0.22))
  ctx.strokeStyle = '#4B2E1B'
  ctx.lineWidth = 2.2
  ctx.strokeRect(outerInset, outerInset, w - outerInset * 2, h - outerInset * 2)

  // Subtle recessed wood moulding line
  const midInset = Math.max(8, Math.round(frameT * 0.5))
  ctx.strokeStyle = '#331E12'
  ctx.lineWidth = 1.4
  ctx.strokeRect(midInset, midInset, w - midInset * 2, h - midInset * 2)

  // Warm inner lamplight bevel catching the inside edge of the timber frame
  ctx.strokeStyle = '#7C502B'
  ctx.lineWidth = 2.8
  ctx.strokeRect(frameT - 1.4, frameT - 1.4, innerW + 2.8, innerH + 2.8)

  // Traditional carved wooden corner fretwork brackets (回纹角花) inside the 4 corners
  const fretScale = Math.min(1.15, Math.max(0.75, frameT / 30))
  const drawCornerFret = (cx: number, cy: number, sx: number, sy: number) => {
    ctx.save()
    ctx.translate(cx, cy)
    ctx.scale(sx * fretScale, sy * fretScale)
    ctx.fillStyle = '#24160E'
    ctx.strokeStyle = '#5E3B20'
    ctx.lineWidth = 1.6

    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(50, 0)
    ctx.lineTo(50, 12)
    ctx.lineTo(24, 12)
    ctx.lineTo(24, 24)
    ctx.lineTo(12, 24)
    ctx.lineTo(12, 50)
    ctx.lineTo(0, 50)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()

    ctx.strokeStyle = '#7E532D'
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.moveTo(6, 38)
    ctx.lineTo(6, 6)
    ctx.lineTo(38, 6)
    ctx.stroke()
    ctx.restore()
  }

  drawCornerFret(frameT, frameT, 1, 1)
  drawCornerFret(w - frameT, frameT, -1, 1)
  drawCornerFret(frameT, h - frameT, 1, -1)
  drawCornerFret(w - frameT, h - frameT, -1, -1)

  ctx.restore()
}

export function ShadowPuppetClock({
  timeZone,
  scale,
  isFullscreen,
  dimMode,
  use24h,
  showSeconds,
  gongSound,
  ariaLabel,
}: ShadowPuppetClockProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const gongSoundRef = useRef(gongSound)
  const dimModeRef = useRef(dimMode)
  const use24hRef = useRef(use24h)
  const showSecondsRef = useRef(showSeconds)
  const scaleRef = useRef(scale)
  const timeZoneRef = useRef(timeZone)
  const isFullscreenRef = useRef(isFullscreen)

  useEffect(() => {
    gongSoundRef.current = gongSound
  }, [gongSound])

  useEffect(() => {
    dimModeRef.current = dimMode
  }, [dimMode])

  useEffect(() => {
    use24hRef.current = use24h
  }, [use24h])

  useEffect(() => {
    showSecondsRef.current = showSeconds
  }, [showSeconds])

  useEffect(() => {
    scaleRef.current = scale
  }, [scale])

  useEffect(() => {
    timeZoneRef.current = timeZone
  }, [timeZone])

  useEffect(() => {
    isFullscreenRef.current = isFullscreen
  }, [isFullscreen])

  useEffect(() => {
    const canvas = canvasRef.current
    const container = containerRef.current
    if (!canvas || !container) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const linenPattern = createLinenPattern(ctx)

    // Watch prefers-reduced-motion live
    const mediaQuery =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null
    let reducedMotion = mediaQuery?.matches ?? false
    const onMotionChange = (e: MediaQueryListEvent) => {
      reducedMotion = e.matches
    }
    if (mediaQuery) {
      if (typeof mediaQuery.addEventListener === 'function') {
        mediaQuery.addEventListener('change', onMotionChange)
      }
    }

    // Resize canvas crisply to match display container local dimensions (works accurately even under 90° CSS rotation!)
    let currentDpr = 1
    const syncCanvasSize = () => {
      const cssW = container.clientWidth
      const cssH = container.clientHeight
      if (cssW <= 0 || cssH <= 0) return
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5)
      currentDpr = dpr
      const targetW = Math.max(240, Math.round(cssW * dpr))
      const targetH = Math.max(200, Math.round(cssH * dpr))
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW
        canvas.height = targetH
      }
    }
    syncCanvasSize()

    let resizeObserver: ResizeObserver | null = null
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(syncCanvasSize)
      resizeObserver.observe(container)
    }
    window.addEventListener('resize', syncCanvasSize)

    // Cached timezone formatter & per-second HMS cache (zero GC churn at 60fps)
    let cachedTz = ''
    let tzFormatter: Intl.DateTimeFormat | null = null
    let lastSecondEpoch = -1
    let cachedHms: HmsTime = { h24: 0, m: 0, s: 0 }
    let lastChimedEpoch = -1

    let rafId = 0
    const renderFrame = () => {
      const nowMs = Date.now()
      const secEpoch = Math.floor(nowMs / 1000)
      const subSec = (nowMs % 1000) / 1000
      const tSec = nowMs / 1000

      const activeTz = timeZoneRef.current
      if (activeTz !== cachedTz) {
        cachedTz = activeTz
        lastSecondEpoch = -1
        if (activeTz !== 'local') {
          try {
            tzFormatter = new Intl.DateTimeFormat('en-US', {
              timeZone: activeTz,
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
              hourCycle: 'h23',
            })
          } catch {
            tzFormatter = null
          }
        } else {
          tzFormatter = null
        }
      }

      if (secEpoch !== lastSecondEpoch) {
        lastSecondEpoch = secEpoch
        cachedHms = resolveHmsInTimeZone(new Date(nowMs), activeTz, tzFormatter)
      }

      // Trigger optional soft bronze gong chime right on beak impact (every second when showSeconds is on, or on minute turn when off)
      const shouldChimeNow = showSecondsRef.current || cachedHms.s === 0
      if (
        gongSoundRef.current &&
        shouldChimeNow &&
        subSec >= 0.04 &&
        lastChimedEpoch !== secEpoch
      ) {
        lastChimedEpoch = secEpoch
        const accent =
          cachedHms.s === 0 ? 'minute' : cachedHms.s % 10 === 0 ? 'ten' : 'normal'
        playSoftGongStrike(accent)
      } else if (!gongSoundRef.current || !shouldChimeNow) {
        lastChimedEpoch = secEpoch
      }

      // Compute gentle multi-harmonic oil-lamp brightness flicker
      const flicker = reducedMotion
        ? 1.0
        : 1.0 +
          0.015 * Math.sin(tSec * 2.15) +
          0.01 * Math.sin(tSec * 5.2 + 1.1) +
          0.006 * Math.sin(tSec * 8.7 + 2.4)
      const lampDx = reducedMotion ? 0 : Math.sin(tSec * 1.1) * 5.5
      const lampDy = reducedMotion ? 0 : Math.cos(tSec * 1.55) * 4.0

      // Full-bleed edge-to-edge viewport rendering in fullscreen; fixed 1200x750 theatre box in card preview
      const fullBleed = isFullscreenRef.current
      const viewW = fullBleed ? canvas.width / currentDpr : STAGE_W
      const viewH = fullBleed ? canvas.height / currentDpr : STAGE_H
      const frameT = fullBleed
        ? Math.max(16, Math.min(34, Math.round(Math.min(viewW, viewH) * 0.028)))
        : FRAME_T
      const innerW = Math.max(100, viewW - frameT * 2)
      const innerH = Math.max(100, viewH - frameT * 2)

      ctx.save()
      if (fullBleed) {
        ctx.setTransform(currentDpr, 0, 0, currentDpr, 0, 0)
      } else {
        ctx.setTransform(canvas.width / STAGE_W, 0, 0, canvas.height / STAGE_H, 0, 0)
      }
      ctx.globalCompositeOperation = 'source-over'
      ctx.globalAlpha = 1

      // 1. Backlit linen screen with oil lamp glow & flicker spanning the full aperture
      drawBacklitLinenScreen(
        ctx,
        linenPattern,
        flicker,
        lampDx,
        lampDy,
        frameT,
        frameT,
        innerW,
        innerH,
      )

      // 2. Clip puppet & scenery layers to the full linen aperture and draw with MULTIPLY blend!
      ctx.save()
      ctx.beginPath()
      ctx.rect(frameT, frameT, innerW, innerH)
      ctx.clip()
      ctx.globalCompositeOperation = 'multiply'

      if (fullBleed) {
        // Fit the 1128x678 inner puppet tableau cleanly inside the full viewport (honouring scale: compact/large/giant)
        const isPortrait = innerH > innerW * 1.05
        const scaleMult =
          scaleRef.current === 'giant'
            ? 1.0
            : scaleRef.current === 'large'
              ? isPortrait
                ? 0.96
                : 0.93
              : 0.84
        const puppetScale = Math.min(innerW / SCREEN_W, innerH / SCREEN_H) * scaleMult
        const offsetX = frameT + (innerW - SCREEN_W * puppetScale) * 0.5 - SCREEN_X * puppetScale
        // On landscape screens anchor stage sill to bottom edge; on portrait phones center vertically so puppets are never crushed at the bottom!
        const offsetY = isPortrait
          ? frameT + (innerH - SCREEN_H * puppetScale) * 0.46 - SCREEN_Y * puppetScale
          : frameT + innerH - (SCREEN_Y + SCREEN_H) * puppetScale
        const leftEdgeStageX = (frameT - offsetX) / puppetScale
        const rightEdgeStageX = (frameT + innerW - offsetX) / puppetScale
        const bottomEdgeStageY = (frameT + innerH - offsetY) / puppetScale

        ctx.save()
        ctx.translate(offsetX, offsetY)
        ctx.scale(puppetScale, puppetScale)

        drawScenery(ctx, tSec, leftEdgeStageX, rightEdgeStageX, bottomEdgeStageY, isPortrait)
        if (showSecondsRef.current) {
          drawBeadCounter(ctx, cachedHms.s, subSec, reducedMotion)
        }
        drawScholarAndScroll(
          ctx,
          cachedHms.h24,
          cachedHms.m,
          cachedHms.s,
          subSec,
          tSec,
          use24hRef.current,
          reducedMotion,
        )
        drawGongAndStand(ctx, cachedHms.s, subSec, showSecondsRef.current, reducedMotion)
        drawCranePuppet(ctx, cachedHms.s, subSec, tSec, showSecondsRef.current, reducedMotion)
        ctx.restore()
      } else {
        drawScenery(ctx, tSec)
        if (showSecondsRef.current) {
          drawBeadCounter(ctx, cachedHms.s, subSec, reducedMotion)
        }
        drawScholarAndScroll(
          ctx,
          cachedHms.h24,
          cachedHms.m,
          cachedHms.s,
          subSec,
          tSec,
          use24hRef.current,
          reducedMotion,
        )
        drawGongAndStand(ctx, cachedHms.s, subSec, showSecondsRef.current, reducedMotion)
        drawCranePuppet(ctx, cachedHms.s, subSec, tSec, showSecondsRef.current, reducedMotion)
      }

      ctx.restore()

      // 3. Subtle drifting warm lamplight dust motes across the full linen screen
      if (!reducedMotion) {
        ctx.save()
        ctx.globalCompositeOperation = 'lighter'
        const moteSpanX = Math.max(120, innerW - 220)
        const moteSpanY = Math.max(100, innerH * 0.55)
        for (let m = 0; m < 7; m++) {
          const mx =
            frameT +
            110 +
            ((m * 193 + tSec * (7 + (m % 3) * 2.5)) % moteSpanX)
          const my =
            frameT +
            innerH * 0.22 +
            ((m * 97) % moteSpanY) +
            Math.sin(tSec * (0.65 + m * 0.13) + m * 1.9) * 18
          const pulse = 0.35 + 0.65 * Math.sin(tSec * 1.1 + m * 2.3) ** 2
          ctx.beginPath()
          ctx.arc(mx, my, 1.5 + (m % 2) * 0.8, 0, Math.PI * 2)
          ctx.fillStyle = `rgba(255, 232, 174, ${(pulse * 0.16).toFixed(3)})`
          ctx.fill()
        }
        ctx.restore()
      }

      // 4. Warm candlelit night-lamp dimming when dim mode is active
      if (dimModeRef.current) {
        ctx.fillStyle = 'rgba(18, 9, 3, 0.52)'
        ctx.fillRect(frameT, frameT, innerW, innerH)
      }

      // 5. Dark carved wooden shadow-theatre proscenium frame hugging the outer edge
      ctx.globalCompositeOperation = 'source-over'
      drawTheatreFrame(ctx, viewW, viewH, frameT)

      ctx.restore()

      rafId = window.requestAnimationFrame(renderFrame)
    }

    rafId = window.requestAnimationFrame(renderFrame)

    return () => {
      window.cancelAnimationFrame(rafId)
      window.removeEventListener('resize', syncCanvasSize)
      resizeObserver?.disconnect()
      if (mediaQuery && typeof mediaQuery.removeEventListener === 'function') {
        mediaQuery.removeEventListener('change', onMotionChange)
      }
    }
  }, [])

  const sizeClass = isFullscreen
    ? 'h-full w-full'
    : scale === 'giant'
      ? 'aspect-[16/10] w-full max-w-[1040px]'
      : scale === 'large'
        ? 'aspect-[16/10] w-full max-w-[860px]'
        : 'aspect-[16/10] w-full max-w-[660px]'

  return (
    <div
      ref={containerRef}
      className={cn(
        'relative mx-auto overflow-hidden select-none',
        !isFullscreen && 'shadow-2xl',
        sizeClass,
      )}
      style={{
        borderRadius: isFullscreen ? '0px' : 'var(--pt-radius-card)',
        boxShadow: isFullscreen
          ? 'none'
          : '0 14px 36px rgba(28, 16, 8, 0.28)',
      }}
    >
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={ariaLabel ?? 'Shadow Puppet Theatre Clock'}
        className="block h-full w-full"
      />
    </div>
  )
}
