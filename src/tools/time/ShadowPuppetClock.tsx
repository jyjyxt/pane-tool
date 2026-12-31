import { useEffect, useRef } from 'react'
import { cn } from '#/components/ui/Primitives'
import {
  observeDevicePixelRatio,
  observeElementVisibility,
} from '#/lib/canvasRuntime'
import { pad2 } from '#/tools/time/timeFormat'

export type ShadowPuppetScene = 'pine' | 'lotus' | 'rain'
export type ShadowPuppetChimeMode = 'off' | 'rhythm' | 'gong' | 'minute'

export const SHADOW_PUPPET_SCENES: readonly ShadowPuppetScene[] = [
  'pine',
  'lotus',
  'rain',
]

export const SHADOW_PUPPET_CHIME_MODES: readonly ShadowPuppetChimeMode[] = [
  'off',
  'rhythm',
  'gong',
  'minute',
]

export function isShadowPuppetScene(value: string): value is ShadowPuppetScene {
  return value === 'pine' || value === 'lotus' || value === 'rain'
}

export interface ShadowPuppetClockProps {
  timeZone: string
  scale: 'compact' | 'large' | 'giant'
  isFullscreen: boolean
  fitViewport?: boolean
  rotated90?: boolean
  dimMode: boolean
  use24h: boolean
  showSeconds: boolean
  showDate?: boolean
  gongSound: boolean
  chimeMode?: ShadowPuppetChimeMode
  scene?: ShadowPuppetScene
  ariaLabel?: string
}

const SHICHEN_BRANCHES = [
  '子',
  '丑',
  '寅',
  '卯',
  '辰',
  '巳',
  '午',
  '未',
  '申',
  '酉',
  '戌',
  '亥',
] as const

function getShichenInfo(h24: number): { branch: string; label: string } {
  const safeH = ((Math.floor(h24) % 24) + 24) % 24
  const idx = Math.floor(((safeH + 1) % 24) / 2)
  const branch = SHICHEN_BRANCHES[idx] ?? '子'
  const half = safeH % 2 === 0 ? '正' : '初'
  return { branch, label: `${branch}${half}` }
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

// Shared Web Audio state for optional bronze gong & wooden bead soundscape
let gongAudioCtx: AudioContext | null = null
let cachedNoiseBuffer: AudioBuffer | null = null
let cachedNoiseSampleRate = 0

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
      cachedNoiseBuffer = null
      cachedNoiseSampleRate = 0
    }
    if (gongAudioCtx.state !== 'running') {
      void gongAudioCtx.resume().catch(() => {})
    }
    return gongAudioCtx
  } catch {
    return null
  }
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer | null {
  try {
    const sr = ctx.sampleRate || 22050
    if (cachedNoiseBuffer && cachedNoiseSampleRate === sr) {
      return cachedNoiseBuffer
    }
    const len = Math.max(256, Math.round(sr * 0.08))
    const buffer = ctx.createBuffer(1, len, sr)
    const ch = buffer.getChannelData(0)
    // Deterministic subtle noise seed for crisp mallet & bead transients
    let seed = 0x517cc1b7
    for (let i = 0; i < len; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      const env = Math.exp(-i / (len * 0.24))
      ch[i] = ((seed / 4294967295) * 2 - 1) * env
    }
    cachedNoiseBuffer = buffer
    cachedNoiseSampleRate = sr
    return buffer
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

function playWoodenBeadClack(): void {
  const ctx = getGongAudioContext()
  if (!ctx || ctx.state !== 'running') return
  try {
    const now = ctx.currentTime
    const jitter = 0.97 + Math.random() * 0.06
    const master = ctx.createGain()
    master.gain.setValueAtTime(0.0001, now)
    master.gain.linearRampToValueAtTime(0.048, now + 0.003)
    master.gain.exponentialRampToValueAtTime(0.0001, now + 0.055)
    master.connect(ctx.destination)

    // Warm bamboo/rosewood bead click (short pitched woody resonance)
    const osc = ctx.createOscillator()
    const oscGain = ctx.createGain()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(1180 * jitter, now)
    osc.frequency.exponentialRampToValueAtTime(620 * jitter, now + 0.036)
    oscGain.gain.setValueAtTime(0.7, now)
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.04)
    osc.connect(oscGain)
    oscGain.connect(master)
    osc.start(now)
    osc.stop(now + 0.05)
    osc.onended = () => {
      try {
        osc.disconnect()
        oscGain.disconnect()
      } catch {
        // ignore
      }
    }

    const noiseBuf = getNoiseBuffer(ctx)
    if (noiseBuf) {
      const noise = ctx.createBufferSource()
      const filter = ctx.createBiquadFilter()
      const nGain = ctx.createGain()
      noise.buffer = noiseBuf
      filter.type = 'bandpass'
      filter.frequency.setValueAtTime(2400 * jitter, now)
      filter.Q.setValueAtTime(2.6, now)
      nGain.gain.setValueAtTime(0.45, now)
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.024)
      noise.connect(filter)
      filter.connect(nGain)
      nGain.connect(master)
      noise.start(now)
      noise.stop(now + 0.03)
      noise.onended = () => {
        try {
          noise.disconnect()
          filter.disconnect()
          nGain.disconnect()
        } catch {
          // ignore
        }
      }
    }
  } catch {
    // Ignore audio scheduling errors
  }
}

function playSoftGongStrike(
  accent: 'normal' | 'ten' | 'minute' | 'hour' | 'manual',
): void {
  const ctx = getGongAudioContext()
  if (!ctx || ctx.state !== 'running') return
  try {
    const now = ctx.currentTime
    // Subtle organic pitch & velocity drift so consecutive strikes never sound robotic
    const pitchDrift = 0.994 + Math.random() * 0.012
    const velDrift = 0.94 + Math.random() * 0.12

    const master = ctx.createGain()
    const baseGain =
      (accent === 'hour'
        ? 0.165
        : accent === 'minute'
          ? 0.135
          : accent === 'manual'
            ? 0.125
            : accent === 'ten'
              ? 0.105
              : 0.072) * velDrift
    const decay =
      accent === 'hour'
        ? 1.9
        : accent === 'minute'
          ? 1.45
          : accent === 'manual'
            ? 1.2
            : accent === 'ten'
              ? 0.98
              : 0.62

    master.gain.setValueAtTime(0.0001, now)
    master.gain.linearRampToValueAtTime(baseGain, now + 0.007)
    master.gain.exponentialRampToValueAtTime(0.0001, now + decay)
    master.connect(ctx.destination)

    // Percussive beak/mallet contact transient (8-14ms bandpass shimmer)
    const noiseBuf = getNoiseBuffer(ctx)
    if (noiseBuf) {
      const hit = ctx.createBufferSource()
      const bp = ctx.createBiquadFilter()
      const hGain = ctx.createGain()
      hit.buffer = noiseBuf
      bp.type = 'bandpass'
      bp.frequency.setValueAtTime(
        (accent === 'minute' || accent === 'hour' ? 1450 : 1950) * pitchDrift,
        now,
      )
      bp.Q.setValueAtTime(2.0, now)
      hGain.gain.setValueAtTime(0.32, now)
      hGain.gain.exponentialRampToValueAtTime(0.001, now + 0.032)
      hit.connect(bp)
      bp.connect(hGain)
      hGain.connect(master)
      hit.start(now)
      hit.stop(now + 0.04)
      hit.onended = () => {
        try {
          hit.disconnect()
          bp.disconnect()
          hGain.disconnect()
        } catch {
          // ignore
        }
      }
    }

    // Warm Chinese opera bronze gong (xiao luo / da luo) inharmonic partial cluster
    const isDeep = accent === 'minute' || accent === 'hour'
    const baseFreq = (isDeep ? 268 : 332) * pitchDrift
    const partials: Array<[number, number, OscillatorType, number, number]> = [
      // [freq, amp, wave, duration, pitchBendRatio] — slight upward bloom on xiao-luo, slight warm settle on da-luo
      [baseFreq, 1.0, 'sine', decay, isDeep ? 0.986 : 1.012],
      [baseFreq * 1.53, 0.52, 'triangle', decay * 0.82, isDeep ? 0.99 : 1.008],
      [baseFreq * 2.38, 0.26, 'sine', decay * 0.56, 0.994],
      [baseFreq * 3.62, 0.11, 'sine', decay * 0.34, 0.992],
    ]

    for (const [freq, amp, type, dur, bend] of partials) {
      const osc = ctx.createOscillator()
      const pGain = ctx.createGain()
      osc.type = type
      osc.frequency.setValueAtTime(freq, now)
      osc.frequency.exponentialRampToValueAtTime(freq * bend, now + Math.min(0.28, dur * 0.45))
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
  month: number
  day: number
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
      let month = date.getMonth() + 1
      let day = date.getDate()
      for (const part of parts) {
        const num = Number(part.value)
        if (!Number.isFinite(num)) continue
        if (part.type === 'hour') h24 = num === 24 ? 0 : num
        else if (part.type === 'minute') m = num
        else if (part.type === 'second') s = num
        else if (part.type === 'month') month = num
        else if (part.type === 'day') day = num
      }
      return { h24, m, s, month, day }
    } catch {
      // fall through to local time
    }
  }
  return {
    h24: date.getHours(),
    m: date.getMinutes(),
    s: date.getSeconds(),
    month: date.getMonth() + 1,
    day: date.getDate(),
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
  dimAmount: number,
  screenX: number,
  screenY: number,
  screenW: number,
  screenH: number,
): void {
  // Base warm oil-lamplit linen radial gradient filling the full aperture
  // In dimMode (dimAmount -> 1), tightens into an intimate lone candlelit glow instead of a flat dark wash
  const lampX = screenX + screenW * 0.5 + lampDx
  const lampY = screenY + screenH * 0.53 + lampDy
  const baseRadius = Math.hypot(screenW * 0.62, screenH * 0.62)
  const radius = lerp(baseRadius, baseRadius * 0.82, dimAmount)
  const grad = ctx.createRadialGradient(
    lampX,
    lampY,
    Math.min(screenW, screenH) * lerp(0.04, 0.025, dimAmount),
    lampX,
    lampY,
    radius,
  )

  const hi = clamp01((flicker - 0.94) / 0.12)
  const coreR = Math.round(lerp(lerp(247, 255, hi), lerp(188, 204, hi), dimAmount))
  const coreG = Math.round(lerp(lerp(232, 244, hi), lerp(132, 146, hi), dimAmount))
  const coreB = Math.round(lerp(lerp(186, 206, hi), lerp(68, 82, hi), dimAmount))

  const mid1R = Math.round(lerp(244, 152, dimAmount) * flicker)
  const mid1G = Math.round(lerp(218, 98, dimAmount) * flicker)
  const mid1B = Math.round(lerp(160, 44, dimAmount) * flicker)

  const mid2R = Math.round(lerp(220, 96, dimAmount) * flicker)
  const mid2G = Math.round(lerp(176, 56, dimAmount) * flicker)
  const mid2B = Math.round(lerp(108, 22, dimAmount) * flicker)

  const edgeR = Math.round(lerp(176, 44, dimAmount) * flicker)
  const edgeG = Math.round(lerp(126, 23, dimAmount) * flicker)
  const edgeB = Math.round(lerp(68, 9, dimAmount) * flicker)

  grad.addColorStop(0, `rgb(${coreR}, ${coreG}, ${coreB})`)
  grad.addColorStop(lerp(0.38, 0.32, dimAmount), `rgb(${mid1R}, ${mid1G}, ${mid1B})`)
  grad.addColorStop(lerp(0.74, 0.68, dimAmount), `rgb(${mid2R}, ${mid2G}, ${mid2B})`)
  grad.addColorStop(1, `rgb(${edgeR}, ${edgeG}, ${edgeB})`)

  ctx.fillStyle = grad
  ctx.fillRect(screenX, screenY, screenW, screenH)

  // Woven linen cloth grain
  if (linenPattern) {
    ctx.save()
    ctx.globalAlpha = lerp(1, 0.72, dimAmount)
    ctx.fillStyle = linenPattern
    ctx.fillRect(screenX, screenY, screenW, screenH)
    ctx.restore()
  }

  // Soft warm inner shadow cast by the wooden frame onto the taut linen
  const edgeShade = lerp(1, 1.45, dimAmount)
  const topH = Math.min(48, screenH * 0.065)
  const topShadow = ctx.createLinearGradient(0, screenY, 0, screenY + topH)
  topShadow.addColorStop(0, `rgba(46, 22, 8, ${Math.min(0.62, 0.34 * edgeShade).toFixed(3)})`)
  topShadow.addColorStop(1, 'rgba(46, 22, 8, 0)')
  ctx.fillStyle = topShadow
  ctx.fillRect(screenX, screenY, screenW, topH)

  const botH = Math.min(56, screenH * 0.075)
  const bottomShadow = ctx.createLinearGradient(0, screenY + screenH, 0, screenY + screenH - botH)
  bottomShadow.addColorStop(0, `rgba(46, 22, 8, ${Math.min(0.66, 0.38 * edgeShade).toFixed(3)})`)
  bottomShadow.addColorStop(1, 'rgba(46, 22, 8, 0)')
  ctx.fillStyle = bottomShadow
  ctx.fillRect(screenX, screenY + screenH - botH, screenW, botH)

  const sideW = Math.min(42, screenW * 0.045)
  const leftShadow = ctx.createLinearGradient(screenX, 0, screenX + sideW, 0)
  leftShadow.addColorStop(0, `rgba(46, 22, 8, ${Math.min(0.56, 0.28 * edgeShade).toFixed(3)})`)
  leftShadow.addColorStop(1, 'rgba(46, 22, 8, 0)')
  ctx.fillStyle = leftShadow
  ctx.fillRect(screenX, screenY, sideW, screenH)

  const rightShadow = ctx.createLinearGradient(screenX + screenW, 0, screenX + screenW - sideW, 0)
  rightShadow.addColorStop(0, `rgba(46, 22, 8, ${Math.min(0.56, 0.28 * edgeShade).toFixed(3)})`)
  rightShadow.addColorStop(1, 'rgba(46, 22, 8, 0)')
  ctx.fillStyle = rightShadow
  ctx.fillRect(screenX + screenW - sideW, screenY, sideW, screenH)
}

function drawUltrawideLatticeWings(
  ctx: CanvasRenderingContext2D,
  leftEdgeX: number,
  rightEdgeX: number,
  sillTopY: number,
): void {
  const leftMargin = SCREEN_X - leftEdgeX
  const rightMargin = rightEdgeX - (SCREEN_X + SCREEN_W)
  if (leftMargin < 54 && rightMargin < 54) return

  const drawWing = (startX: number, wingW: number) => {
    const pad = 16
    const x0 = startX + pad
    const w = Math.min(180, wingW - pad * 2)
    if (w < 26) return
    const y0 = 66
    const y1 = sillTopY - 12

    ctx.save()
    ctx.globalAlpha = 0.26
    ctx.strokeStyle = HIDE.inkSoft
    ctx.lineWidth = 2.4
    ctx.strokeRect(x0, y0, w, y1 - y0)

    // Traditional stepped Chinese fretwork lattice bars (步步锦窗棂)
    ctx.lineWidth = 1.6
    ctx.strokeRect(x0 + 8, y0 + 8, w - 16, y1 - y0 - 16)
    const rows = 5
    const rowH = (y1 - y0 - 16) / rows
    for (let r = 1; r < rows; r++) {
      const ry = y0 + 8 + r * rowH
      ctx.beginPath()
      ctx.moveTo(x0 + 8, ry)
      ctx.lineTo(x0 + w - 8, ry)
      ctx.stroke()
    }
    const midX = x0 + w * 0.5
    ctx.beginPath()
    ctx.moveTo(midX, y0 + 8)
    ctx.lineTo(midX, y1 - 8)
    ctx.stroke()

    // Pierced central lattice diamonds
    for (let r = 0; r < rows; r++) {
      const cy = y0 + 8 + (r + 0.5) * rowH
      ctx.beginPath()
      addDiamondCutout(ctx, midX, cy, Math.min(16, w * 0.22), Math.min(20, rowH * 0.3))
      ctx.stroke()
    }
    ctx.restore()
  }

  if (leftMargin >= 54) {
    drawWing(leftEdgeX, leftMargin)
  }
  if (rightMargin >= 54) {
    drawWing(SCREEN_X + SCREEN_W, rightMargin)
  }
}

function drawScenery(
  ctx: CanvasRenderingContext2D,
  tSec: number,
  scene: ShadowPuppetScene = 'pine',
  parallaxX = 0,
  parallaxY = 0,
  leftEdgeX = SCREEN_X,
  rightEdgeX = SCREEN_X + SCREEN_W,
  bottomEdgeY = SCREEN_Y + SCREEN_H,
  isPortraitSuspended = false,
): void {
  const sway = Math.sin(tSec * 0.65) * 2.5
  const sillBottomY = isPortraitSuspended ? 706 : bottomEdgeY

  // Ultrawide architectural lattice wings when viewport extends beyond 16:10 theatre
  drawUltrawideLatticeWings(ctx, leftEdgeX, rightEdgeX, 668)

  // Distant far-plane silhouette layer (soft translucent opacity -> authentic off-screen depth)
  ctx.save()
  ctx.translate(-parallaxX * 0.65, -parallaxY * 0.55)

  // Soft distant cloud / mountain / pavilion eaves depending on chosen scene
  if (scene === 'pine') {
    // Distant misty mountain ridge softly framing behind the bamboo & scholar
    ctx.save()
    ctx.globalAlpha = 0.12
    ctx.beginPath()
    ctx.moveTo(leftEdgeX, 668)
    ctx.bezierCurveTo(180, 560, 320, 520, 480, 578)
    ctx.bezierCurveTo(640, 622, 820, 540, 1020, 568)
    ctx.lineTo(rightEdgeX, 620)
    ctx.lineTo(rightEdgeX, 668)
    ctx.closePath()
    ctx.fillStyle = HIDE.indigo
    ctx.fill()
    ctx.restore()

    // Faint carved shadow cloud curl drifting subtly in upper-center open sky
    ctx.save()
    ctx.globalAlpha = 0.22
    const cx = 612 + Math.sin(tSec * 0.22) * 9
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
    ctx.strokeStyle = 'rgba(78, 52, 34, 0.55)'
    ctx.lineWidth = 1.2
    ctx.stroke()
    ctx.restore()
  } else if (scene === 'lotus') {
    // Distant curved garden moon-bridge / lakeside arch in soft mist
    ctx.save()
    ctx.globalAlpha = 0.16
    ctx.beginPath()
    ctx.moveTo(490, 666)
    ctx.quadraticCurveTo(640, 594, 790, 666)
    ctx.lineTo(768, 666)
    ctx.quadraticCurveTo(640, 614, 512, 666)
    ctx.closePath()
    ctx.fillStyle = HIDE.indigo
    ctx.fill()
    ctx.restore()

    // Graceful willow wisps swaying softly from upper-right edge
    const willowAnchorX = Math.max(SCREEN_X + SCREEN_W + 2, rightEdgeX + 2)
    ctx.save()
    ctx.globalAlpha = 0.58
    for (let strand = 0; strand < 3; strand++) {
      const startX = willowAnchorX - 24 - strand * 48
      const endY = 310 + strand * 46
      const sSway = Math.sin(tSec * 0.85 + strand * 1.1) * (5 + strand * 2)
      ctx.strokeStyle = HIDE.jadeDeep
      ctx.lineWidth = 2.0
      ctx.beginPath()
      ctx.moveTo(startX, 46)
      ctx.quadraticCurveTo(startX - 18 + sSway * 0.5, endY * 0.52, startX - 32 + sSway, endY)
      ctx.stroke()
      for (let leaf = 0; leaf < 5; leaf++) {
        const u = 0.24 + leaf * 0.16
        const lx = lerp(startX, startX - 32 + sSway, u) - 6 * (1 - u)
        const ly = lerp(46, endY, u)
        const side = leaf % 2 === 0 ? -1 : 1
        ctx.save()
        ctx.translate(lx, ly)
        ctx.rotate(side * 0.55 + sSway * 0.015)
        ctx.beginPath()
        ctx.moveTo(0, 0)
        ctx.quadraticCurveTo(side * 10, 6, side * 18, 16)
        ctx.quadraticCurveTo(side * 6, 12, 0, 0)
        ctx.fillStyle = HIDE.jade
        ctx.fill()
        ctx.restore()
      }
    }
    ctx.restore()
  } else {
    // 'rain' (夜雨听竹): Upturned classical pavilion eaves silhouette in upper-left background mist
    ctx.save()
    ctx.globalAlpha = 0.24
    const px = Math.min(72, leftEdgeX + 36)
    ctx.beginPath()
    ctx.moveTo(px - 20, 232)
    ctx.quadraticCurveTo(px + 68, 224, px + 148, 206)
    ctx.quadraticCurveTo(px + 178, 198, px + 196, 182)
    ctx.quadraticCurveTo(px + 186, 208, px + 158, 220)
    ctx.lineTo(px + 132, 226)
    ctx.lineTo(px + 132, 246)
    ctx.lineTo(px - 20, 246)
    ctx.closePath()
    ctx.fillStyle = HIDE.indigoDeep
    ctx.fill()
    // Subtle hanging palace lantern silhouette beneath the pavilion eave
    const lanternSway = Math.sin(tSec * 1.15) * 3.5
    ctx.strokeStyle = HIDE.inkSoft
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.moveTo(px + 152, 218)
    ctx.lineTo(px + 152 + lanternSway, 246)
    ctx.stroke()
    ctx.beginPath()
    ctx.ellipse(px + 152 + lanternSway, 260, 12, 16, 0, 0, Math.PI * 2)
    ctx.fillStyle = HIDE.crimson
    ctx.fill()
    ctx.restore()

    // Diagonal translucent rain threads drifting calmly across the backlit linen
    ctx.save()
    ctx.strokeStyle = 'rgba(138, 92, 42, 0.22)'
    ctx.lineWidth = 1.15
    ctx.lineCap = 'round'
    const rainSpanW = Math.max(STAGE_W, rightEdgeX - leftEdgeX + 120)
    for (let r = 0; r < 22; r++) {
      const speed = 155 + (r % 5) * 28
      const dropLen = 26 + (r % 4) * 9
      const rawY = ((tSec * speed + r * 97) % 640) + 42
      const baseX = leftEdgeX + ((r * 137 + Math.floor(tSec * 0.4) * 0) % rainSpanW)
      const rx = baseX - (rawY - 42) * 0.22
      ctx.beginPath()
      ctx.moveTo(rx, rawY)
      ctx.lineTo(rx - dropLen * 0.22, rawY + dropLen)
      ctx.stroke()
    }
    ctx.restore()
  }

  ctx.restore() // end distant parallax layer

  // Stage ground rail & scholar's rock / pond sill extending continuously edge-to-edge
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

  if (scene === 'lotus') {
    // Translucent lotus pond surface ripples, carved lotus pads & crimson bloom + gliding koi!
    ctx.save()
    ctx.strokeStyle = 'rgba(30, 130, 100, 0.42)'
    ctx.lineWidth = 1.6
    for (let w = 0; w < 3; w++) {
      const wy = 656 + w * 4.5
      const phase = tSec * 1.4 + w * 2.1
      ctx.beginPath()
      ctx.moveTo(86, wy)
      ctx.bezierCurveTo(
        260,
        wy + Math.sin(phase) * 2.4,
        520,
        wy - Math.sin(phase + 1) * 2.4,
        790,
        wy,
      )
      ctx.stroke()
    }

    // Left lotus pad & blooming crimson-saffron lotus flower
    const lotusBaseX = Math.min(116, leftEdgeX + 82)
    ctx.strokeStyle = HIDE.jadeDeep
    ctx.lineWidth = 3.2
    ctx.beginPath()
    ctx.moveTo(lotusBaseX, 668)
    ctx.quadraticCurveTo(lotusBaseX - 8 + sway * 0.5, 576, lotusBaseX + 6 + sway, 492)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(lotusBaseX + 26, 668)
    ctx.quadraticCurveTo(lotusBaseX + 34 + sway * 0.4, 608, lotusBaseX + 22 + sway * 0.8, 552)
    ctx.stroke()

    // Tilted carved lotus leaf
    ctx.save()
    ctx.translate(lotusBaseX + 22 + sway * 0.8, 548)
    ctx.rotate(-0.18)
    ctx.beginPath()
    ctx.ellipse(0, 0, 38, 14, 0, 0, Math.PI * 2)
    addDiamondCutout(ctx, -12, 0, 6, 3)
    addDiamondCutout(ctx, 12, 0, 6, 3)
    ctx.fillStyle = HIDE.jade
    ctx.fill('evenodd')
    ctx.strokeStyle = HIDE.inkSoft
    ctx.lineWidth = 1.4
    ctx.stroke()
    ctx.restore()

    // Blooming lotus flower
    ctx.save()
    ctx.translate(lotusBaseX + 6 + sway, 486)
    for (const [rot, rx, ry, col] of [
      [-0.55, 11, 22, HIDE.crimson],
      [0.55, 11, 22, HIDE.crimson],
      [-0.25, 10, 26, HIDE.crimsonDeep],
      [0.25, 10, 26, HIDE.crimsonDeep],
      [0, 11, 28, HIDE.crimson],
    ] as const) {
      ctx.save()
      ctx.rotate(rot)
      ctx.beginPath()
      ctx.moveTo(0, 8)
      ctx.quadraticCurveTo(rx, -ry * 0.4, 0, -ry)
      ctx.quadraticCurveTo(-rx, -ry * 0.4, 0, 8)
      ctx.closePath()
      ctx.fillStyle = col
      ctx.fill()
      ctx.strokeStyle = HIDE.inkSoft
      ctx.lineWidth = 1.1
      ctx.stroke()
      ctx.restore()
    }
    ctx.beginPath()
    ctx.arc(0, -4, 4.2, 0, Math.PI * 2)
    ctx.fillStyle = HIDE.saffronBright
    ctx.fill()
    ctx.restore()

    // Subtle gliding crimson koi silhouette near pond foreground
    const koiX = 430 + Math.sin(tSec * 0.28) * 165
    const koiDir = Math.cos(tSec * 0.28) >= 0 ? 1 : -1
    const tailWag = Math.sin(tSec * 4.5) * 4.5
    ctx.save()
    ctx.globalAlpha = 0.62
    ctx.translate(koiX, 650 + Math.sin(tSec * 0.9) * 2.5)
    ctx.scale(koiDir, 1)
    ctx.beginPath()
    ctx.moveTo(22, 0)
    ctx.quadraticCurveTo(6, -9, -14, -3)
    ctx.lineTo(-28, -9 + tailWag)
    ctx.quadraticCurveTo(-22, 0, -28, 9 + tailWag)
    ctx.lineTo(-14, 3)
    ctx.quadraticCurveTo(6, 9, 22, 0)
    ctx.closePath()
    ctx.fillStyle = HIDE.crimson
    ctx.fill()
    ctx.restore()
    ctx.restore()
  } else {
    // 'pine' & 'rain': Delicate translucent jade bamboo sprig rising gently on far left
    const bambooBaseX = Math.min(76, leftEdgeX + 44)
    const rainBend = scene === 'rain' ? 1.55 : 1.0
    ctx.save()
    ctx.globalAlpha = 0.84
    ctx.strokeStyle = HIDE.jadeDeep
    ctx.lineWidth = 4.2
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(bambooBaseX, 672)
    ctx.quadraticCurveTo(
      bambooBaseX + 6 + sway * 0.45 * rainBend,
      480,
      bambooBaseX - 8 + sway * rainBend,
      250,
    )
    ctx.stroke()

    // Bamboo nodes
    for (const ny of [580, 492, 408, 326]) {
      const nx = bambooBaseX + ((672 - ny) / 422) * (-8 + sway * rainBend)
      ctx.strokeStyle = HIDE.inkSoft
      ctx.lineWidth = 2.0
      ctx.beginPath()
      ctx.moveTo(nx - 5, ny)
      ctx.lineTo(nx + 5, ny - 1)
      ctx.stroke()
    }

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
      ctx.lineWidth = 1.0
      ctx.stroke()
      ctx.restore()
    }

    drawBambooLeaf(bambooBaseX + sway * 0.5 * rainBend, 492, -0.45, 52)
    drawBambooLeaf(bambooBaseX + sway * 0.5 * rainBend, 492, -0.82, 44)
    drawBambooLeaf(bambooBaseX - 2 + sway * 0.7 * rainBend, 408, -0.22, 58)
    drawBambooLeaf(bambooBaseX - 2 + sway * 0.7 * rainBend, 408, -0.62, 48)
    drawBambooLeaf(bambooBaseX - 5 + sway * 0.85 * rainBend, 326, -0.35, 54)
    drawBambooLeaf(bambooBaseX - 5 + sway * 0.85 * rainBend, 326, 0.14, 42)
    drawBambooLeaf(bambooBaseX - 8 + sway * rainBend, 260, -0.58, 44)
    ctx.restore()

    if (scene === 'pine') {
      // Pine bough peeking softly from upper-right edge (crane & pine = 松鹤延年)
      const pineAnchorX = Math.max(SCREEN_X + SCREEN_W + 4, rightEdgeX + 4)
      const pineTipX = Math.max(1036, rightEdgeX - 124)
      ctx.save()
      ctx.globalAlpha = 0.84
      ctx.strokeStyle = HIDE.inkSoft
      ctx.lineWidth = 5.6
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(pineAnchorX, 210)
      ctx.bezierCurveTo(pineAnchorX - 54, 216, pineTipX + 49, 240, pineTipX + sway * 0.5, 232)
      ctx.stroke()
      ctx.lineWidth = 3.2
      ctx.beginPath()
      ctx.moveTo(pineAnchorX - 58, 224)
      ctx.quadraticCurveTo(pineTipX + 46, 256, pineTipX + 18 + sway * 0.5, 266)
      ctx.stroke()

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
        ctx.strokeStyle = HIDE.inkSoft
        ctx.lineWidth = 1.3
        ctx.stroke()
        for (let i = -3; i <= 3; i++) {
          const a = -Math.PI / 2 + i * 0.2
          ctx.beginPath()
          ctx.moveTo(0, 0)
          ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r)
          ctx.strokeStyle = HIDE.inkSoft
          ctx.lineWidth = 0.95
          ctx.stroke()
        }
        ctx.restore()
      }

      drawPineFan(pineTipX + 6 + sway * 0.5, 232, 26, -0.3)
      drawPineFan(pineTipX + 44 + sway * 0.3, 218, 28, -0.1)
      drawPineFan(pineAnchorX - 42, 206, 30, 0.1)
      drawPineFan(pineTipX + 26 + sway * 0.5, 264, 22, -0.4)
      ctx.restore()
    } else {
      // 'rain': Soft pulsing puddle ripples along the ground rail
      ctx.save()
      for (let p = 0; p < 3; p++) {
        const pt = (tSec * 0.72 + p * 0.33) % 1
        const rx = 280 + p * 235
        const ry = 665
        ctx.strokeStyle = `rgba(116, 78, 36, ${((1 - pt) * 0.42).toFixed(3)})`
        ctx.lineWidth = 1.2
        ctx.beginPath()
        ctx.ellipse(rx, ry, 6 + pt * 22, 1.5 + pt * 4, 0, 0, Math.PI * 2)
        ctx.stroke()
      }
      ctx.restore()
    }
  }

  ctx.restore()
}

function drawBeadCounter(
  ctx: CanvasRenderingContext2D,
  seconds: number,
  subSec: number,
  reducedMotion: boolean,
  cordPluck = 0,
): void {
  ctx.save()

  // Silk cord stretching across upper screen (vibrates subtly when plucked!)
  ctx.beginPath()
  ctx.moveTo(CORD_LEFT_X, CORD_Y)
  ctx.quadraticCurveTo(
    STAGE_W * 0.5,
    CORD_Y + (CORD_SAG + cordPluck) * 2,
    CORD_RIGHT_X,
    CORD_Y,
  )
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

    const uCord = (x - CORD_LEFT_X) / (CORD_RIGHT_X - CORD_LEFT_X)
    const y = cordYAt(x) + 4 * cordPluck * uCord * (1 - uCord)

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
  month = 1,
  day = 1,
  showColophon = false,
  bowFlourish = 0,
): void {
  // Gentle living puppeteer cadence + subtle respectful lift at minute turn / manual bow
  const breathe = reducedMotion ? 0 : Math.sin(tSec * 1.45) * 2.4
  const headNod = reducedMotion ? 0 : Math.sin(tSec * 0.92 + 0.6) * 0.032
  const minuteFlourish =
    !reducedMotion && seconds === 0 && subSec < 0.65
      ? Math.sin((subSec / 0.65) * Math.PI)
      : 0
  const combinedFlourish = Math.min(1.4, minuteFlourish + bowFlourish)
  const scrollLift = -combinedFlourish * 7.5 + breathe * 0.65
  const sashSway = reducedMotion ? 0 : Math.sin(tSec * 1.25 - 0.5) * 0.055 + bowFlourish * 0.08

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
  // Translucent dyed-hide gradient: warm backlit glow through center, richer dye along folds
  const skirtGrad = ctx.createRadialGradient(hipX + 4, 560, 12, hipX, 570, 118)
  skirtGrad.addColorStop(0, HIDE.jadeBright)
  skirtGrad.addColorStop(0.62, HIDE.jade)
  skirtGrad.addColorStop(1, HIDE.jadeDeep)
  ctx.fillStyle = skirtGrad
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
  const underGrad = ctx.createLinearGradient(hipX - 14, hipY, hipX + 28, 646)
  underGrad.addColorStop(0, '#D4362B')
  underGrad.addColorStop(0.55, HIDE.crimson)
  underGrad.addColorStop(1, HIDE.crimsonDeep)
  ctx.fillStyle = underGrad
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
  const bodiceGrad = ctx.createRadialGradient(
    shoulderX + 4,
    shoulderY + 64,
    10,
    shoulderX,
    shoulderY + 68,
    92,
  )
  bodiceGrad.addColorStop(0, HIDE.jadeBright)
  bodiceGrad.addColorStop(0.65, HIDE.jade)
  bodiceGrad.addColorStop(1, HIDE.jadeDeep)
  ctx.fillStyle = bodiceGrad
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
  ctx.rotate(headNod - minuteFlourish * 0.05 + bowFlourish * 0.14)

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

  // Luminous translucent parchment scroll body (warmer center catching rear oil lamp)
  ctx.beginPath()
  ctx.rect(-hw, -hh + brocadeH, scrollW, scrollH - brocadeH * 2)
  const scrollGrad = ctx.createRadialGradient(0, 0, 14, 0, 0, scrollH * 0.62)
  scrollGrad.addColorStop(0, '#FDF5DF')
  scrollGrad.addColorStop(0.7, HIDE.parchmentLight)
  scrollGrad.addColorStop(1, '#EAD6A8')
  ctx.fillStyle = scrollGrad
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

  // Authentic vermilion Twelve-Shichen scholar's seal stamp (白文时辰印: 子丑寅卯…) in lower-left margin
  const shichen = getShichenInfo(hours24)
  ctx.save()
  ctx.translate(-hw + 23, hh - brocadeH - 23)
  ctx.fillStyle = HIDE.crimson
  ctx.beginPath()
  addRoundedRect(ctx, -9, -9, 18, 18, 2.2)
  ctx.fill()
  ctx.strokeStyle = HIDE.parchmentLight
  ctx.lineWidth = 1.0
  ctx.strokeRect(-7.2, -7.2, 14.4, 14.4)
  ctx.fillStyle = HIDE.parchmentLight
  ctx.font = '700 11.5px "Songti SC", "STSong", "Noto Serif SC", "Kaiti SC", serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(shichen.branch, 0, 0.8)
  ctx.restore()

  // Optional traditional Shichen & date calligraphy colophon along lower scroll margin (toggled via showDate or clicking scroll!)
  if (showColophon) {
    ctx.save()
    ctx.fillStyle = HIDE.crimsonDeep
    ctx.globalAlpha = 0.82
    ctx.font =
      '600 11px "Songti SC", "STSong", "Noto Serif SC", "Iowan Old Style", serif'
    ctx.textAlign = 'right'
    ctx.textBaseline = 'middle'
    ctx.fillText(
      `${shichen.label} · ${pad2(month)}/${pad2(day)}`,
      hw - 15,
      hh - brocadeH - 22,
    )
    ctx.restore()
  }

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
  ctx.fillText(mmStr, 0, showColophon ? 52 : 58)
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
  minutes: number,
  seconds: number,
  subSec: number,
  showSeconds: boolean,
  reducedMotion: boolean,
  manualSwing = 0,
  manualRippleT = -1,
): void {
  const isTen = seconds > 0 && seconds % 10 === 0
  const isMinute = seconds === 0
  const isQuarter = isMinute && minutes % 15 === 0
  const isHour = isMinute && minutes === 0
  const shouldRing = showSeconds || isMinute
  const ampScale = isHour ? 1.55 : isQuarter ? 1.42 : isMinute ? 1.32 : isTen ? 1.18 : 1.0

  // Gong pendulum swing triggered at strike (f = 0.04) + additive manual click strike swing
  let swingAngle = manualSwing
  let rippleT = -1
  if (!reducedMotion && shouldRing && subSec >= 0.04) {
    const dt = subSec - 0.04
    // Positive angle in Canvas 2D (+Y down) swings the hanging gong leftward away from the crane's strike
    swingAngle += 0.145 * ampScale * Math.exp(-5.4 * dt) * Math.sin(19.5 * dt)
    const rippleDur = isHour ? 0.92 : 0.72
    if (dt < rippleDur) {
      rippleT = dt / rippleDur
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

  // Outer gong body (luminous hammered bronze gradient with fine openwork border dots)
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
  const gongGrad = ctx.createRadialGradient(
    -6,
    gongLocalY - 8,
    8,
    0,
    gongLocalY,
    GONG_RADIUS,
  )
  gongGrad.addColorStop(0, '#F3C54D')
  gongGrad.addColorStop(0.58, HIDE.saffron)
  gongGrad.addColorStop(1, '#B36E13')
  ctx.fillStyle = gongGrad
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

  // Central struck boss (锣心) with translucent ruby glow
  ctx.beginPath()
  ctx.arc(0, gongLocalY, 17, 0, Math.PI * 2)
  const bossGrad = ctx.createRadialGradient(-2, gongLocalY - 2, 2, 0, gongLocalY, 17)
  bossGrad.addColorStop(0, '#DC3B2E')
  bossGrad.addColorStop(0.7, HIDE.crimson)
  bossGrad.addColorStop(1, HIDE.crimsonDeep)
  ctx.fillStyle = bossGrad
  ctx.fill()
  ctx.strokeStyle = HIDE.ink
  ctx.lineWidth = 2.2
  ctx.stroke()

  ctx.beginPath()
  ctx.arc(0, gongLocalY, 7.5, 0, Math.PI * 2)
  ctx.fillStyle = HIDE.saffronBright
  ctx.fill()

  ctx.restore() // end swinging gong

  // 3. Translucent Acoustic Resonance Ripples radiating softly from gong boss (clock strike + manual click strike)
  const drawRipples = (t: number, scaleMult: number, ringCount: number) => {
    if (t < 0) return
    const gongBossX = GONG_PIVOT_X - Math.sin(swingAngle) * (GONG_REST_Y - GONG_PIVOT_Y)
    const gongBossY = GONG_PIVOT_Y + Math.cos(swingAngle) * (GONG_REST_Y - GONG_PIVOT_Y)
    for (let ring = 0; ring < ringCount; ring++) {
      const rt = clamp01(t - ring * 0.15)
      if (rt <= 0) continue
      const r = 20 + easeOutCubic(rt) * (96 * scaleMult)
      const alpha = (1 - rt) * (1 - rt) * (ring === 0 ? 0.58 : ring === 1 ? 0.36 : 0.22)
      ctx.beginPath()
      ctx.arc(gongBossX, gongBossY, r, 0, Math.PI * 2)
      ctx.strokeStyle = `rgba(196, 108, 22, ${alpha.toFixed(3)})`
      ctx.lineWidth = 2.5 - rt * 1.4
      ctx.stroke()
    }
  }

  drawRipples(rippleT, ampScale, isHour ? 3 : 2)
  drawRipples(manualRippleT, 1.38, 3)

  ctx.restore()
}

function drawCranePuppet(
  ctx: CanvasRenderingContext2D,
  minutes: number,
  seconds: number,
  subSec: number,
  tSec: number,
  showSeconds: boolean,
  reducedMotion: boolean,
  extraFlutter = 0,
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
  // Celebratory wing flourish on quarter-hours (:15, :30, :45) & top-of-hour (:00)
  let ritualWing = 0
  if (!reducedMotion && seconds === 0 && minutes % 15 === 0 && subSec < 0.92) {
    const ritualAmp = minutes === 0 ? 0.34 : 0.2
    ritualWing = Math.sin((subSec / 0.92) * Math.PI * 2) * ritualAmp * (1 - subSec / 0.92)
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
  wingLift += extraFlutter + ritualWing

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
  const bodyGrad = ctx.createRadialGradient(-4, -4, 8, 0, 2, 74)
  bodyGrad.addColorStop(0, '#FDF5DF')
  bodyGrad.addColorStop(0.7, HIDE.parchment)
  bodyGrad.addColorStop(1, '#E2CC98')
  ctx.fillStyle = bodyGrad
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
  const wingGrad = ctx.createLinearGradient(-12, -26, 110, 14)
  wingGrad.addColorStop(0, HIDE.jadeBright)
  wingGrad.addColorStop(0.6, HIDE.jade)
  wingGrad.addColorStop(1, HIDE.jadeDeep)
  ctx.fillStyle = wingGrad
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

interface StageTransformInfo {
  viewW: number
  viewH: number
  offsetX: number
  offsetY: number
  puppetScale: number
  fullBleed: boolean
}

type PuppetHitZone = 'gong' | 'scroll' | 'scholar' | 'crane' | 'beads' | null

function hitTestStage(
  stageX: number,
  stageY: number,
  showSeconds: boolean,
): PuppetHitZone {
  // 1. Bronze Gong
  if (Math.hypot(stageX - GONG_PIVOT_X, stageY - GONG_REST_Y) <= GONG_RADIUS + 20) {
    return 'gong'
  }
  // 2. Time Scroll
  if (stageX >= 382 && stageX <= 562 && stageY >= 238 && stageY <= 548) {
    return 'scroll'
  }
  // 3. Scholar
  if (stageX >= 164 && stageX <= 368 && stageY >= 204 && stageY <= 660) {
    return 'scholar'
  }
  // 4. Crane
  if (stageX >= 792 && stageX <= 1076 && stageY >= 312 && stageY <= 636) {
    return 'crane'
  }
  // 5. Bead Counter Cord
  if (
    showSeconds &&
    stageX >= CORD_LEFT_X - 10 &&
    stageX <= CORD_RIGHT_X + 10 &&
    stageY >= CORD_Y - 26 &&
    stageY <= CORD_Y + 34
  ) {
    return 'beads'
  }
  return null
}

export function ShadowPuppetClock({
  timeZone,
  scale,
  isFullscreen,
  fitViewport = false,
  rotated90 = false,
  dimMode,
  use24h,
  showSeconds,
  showDate = false,
  gongSound,
  chimeMode,
  scene = 'pine',
  ariaLabel,
}: ShadowPuppetClockProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  const effectiveChimeMode: ShadowPuppetChimeMode =
    chimeMode ?? (gongSound ? 'rhythm' : 'off')

  const chimeModeRef = useRef<ShadowPuppetChimeMode>(effectiveChimeMode)
  const sceneRef = useRef<ShadowPuppetScene>(scene)
  const dimModeRef = useRef(dimMode)
  const use24hRef = useRef(use24h)
  const showSecondsRef = useRef(showSeconds)
  const showDateRef = useRef(showDate)
  const scaleRef = useRef(scale)
  const timeZoneRef = useRef(timeZone)
  const isFullscreenRef = useRef(isFullscreen)
  const rotated90Ref = useRef(rotated90)

  // Interactive & micro-choreography refs (zero React re-renders at 60fps)
  const transformRef = useRef<StageTransformInfo>({
    viewW: STAGE_W,
    viewH: STAGE_H,
    offsetX: 0,
    offsetY: 0,
    puppetScale: 1,
    fullBleed: false,
  })
  const pointerTargetRef = useRef({ x: 0, y: 0 })
  const manualGongAtRef = useRef(-10)
  const scholarBowAtRef = useRef(-10)
  const craneFlutterAtRef = useRef(-10)
  const cordPluckAtRef = useRef(-10)
  const colophonToggleOffsetRef = useRef(false)

  useEffect(() => {
    chimeModeRef.current = effectiveChimeMode
  }, [effectiveChimeMode])

  useEffect(() => {
    sceneRef.current = scene
  }, [scene])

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
    showDateRef.current = showDate
    colophonToggleOffsetRef.current = false
  }, [showDate])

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
    rotated90Ref.current = rotated90
  }, [rotated90])

  useEffect(() => {
    const canvas = canvasRef.current
    const container = containerRef.current
    if (!canvas || !container) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const linenPattern = createLinenPattern(ctx)

    // Offscreen cache for static carved wooden proscenium frame (rebuilt only on resize/mode change)
    let frameCacheCanvas: HTMLCanvasElement | null = null
    let frameCacheKey = ''
    const getCachedFrame = (
      pixelW: number,
      pixelH: number,
      viewW: number,
      viewH: number,
      frameT: number,
      fullBleed: boolean,
      dpr: number,
    ): HTMLCanvasElement | null => {
      if (typeof document === 'undefined') return null
      const key = `${pixelW}x${pixelH}:${frameT}:${fullBleed ? 1 : 0}`
      if (frameCacheCanvas && frameCacheKey === key) {
        return frameCacheCanvas
      }
      const off = frameCacheCanvas ?? document.createElement('canvas')
      off.width = pixelW
      off.height = pixelH
      const octx = off.getContext('2d')
      if (!octx) return null
      octx.clearRect(0, 0, pixelW, pixelH)
      if (fullBleed) {
        octx.setTransform(dpr, 0, 0, dpr, 0, 0)
      } else {
        octx.setTransform(pixelW / STAGE_W, 0, 0, pixelH / STAGE_H, 0, 0)
      }
      drawTheatreFrame(octx, viewW, viewH, frameT)
      frameCacheCanvas = off
      frameCacheKey = key
      return frameCacheCanvas
    }

    // Watch prefers-reduced-motion live
    const mediaQuery =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null
    let reducedMotion = mediaQuery?.matches ?? false
    const onMotionChange = (e: MediaQueryListEvent) => {
      reducedMotion = e.matches
    }
    if (mediaQuery && typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', onMotionChange)
    }

    // Resize canvas crisply to match display container local dimensions (works accurately even under 90° CSS rotation!)
    let currentDpr = 1
    let paintCurrentFrame: (() => void) | null = null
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
        paintCurrentFrame?.()
      }
    }
    syncCanvasSize()

    let resizeObserver: ResizeObserver | null = null
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(syncCanvasSize)
      resizeObserver.observe(container)
    }
    window.addEventListener('resize', syncCanvasSize)
    const stopDprObserver = observeDevicePixelRatio(syncCanvasSize)

    // Pointer coordinate converter (accurately accounts for fullscreen fit + mobile 90° CSS rotation)
    const resolvePointerCoords = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect()
      if (rect.width <= 0 || rect.height <= 0) return null
      const tr = transformRef.current
      let normX: number
      let normY: number
      if (rotated90Ref.current) {
        normX = (clientY - rect.top) / rect.height
        normY = 1 - (clientX - rect.left) / rect.width
      } else {
        normX = (clientX - rect.left) / rect.width
        normY = (clientY - rect.top) / rect.height
      }
      const localX = normX * tr.viewW
      const localY = normY * tr.viewH
      const stageX = tr.fullBleed
        ? (localX - tr.offsetX) / (tr.puppetScale || 1)
        : localX
      const stageY = tr.fullBleed
        ? (localY - tr.offsetY) / (tr.puppetScale || 1)
        : localY
      return { normX, normY, stageX, stageY }
    }

    let lastCursor = ''
    const onPointerMove = (e: PointerEvent) => {
      const coords = resolvePointerCoords(e.clientX, e.clientY)
      if (!coords) return
      pointerTargetRef.current.x = Math.max(-1, Math.min(1, coords.normX * 2 - 1))
      pointerTargetRef.current.y = Math.max(-1, Math.min(1, coords.normY * 2 - 1))
      const zone = hitTestStage(coords.stageX, coords.stageY, showSecondsRef.current)
      const nextCursor = zone ? 'pointer' : ''
      if (nextCursor !== lastCursor) {
        lastCursor = nextCursor
        canvas.style.cursor = nextCursor
      }
    }

    const onPointerLeave = () => {
      pointerTargetRef.current.x = 0
      pointerTargetRef.current.y = 0
      if (lastCursor !== '') {
        lastCursor = ''
        canvas.style.cursor = ''
      }
    }

    const onPointerDown = (e: PointerEvent) => {
      // Only respond to primary click / touch
      if (e.button !== 0) return
      const coords = resolvePointerCoords(e.clientX, e.clientY)
      if (!coords) return
      const zone = hitTestStage(coords.stageX, coords.stageY, showSecondsRef.current)
      if (!zone) return
      const nowSec = performance.now() / 1000
      if (zone === 'gong') {
        manualGongAtRef.current = nowSec
        craneFlutterAtRef.current = nowSec
        unlockGongAudio()
        playSoftGongStrike('manual')
      } else if (zone === 'scroll' || zone === 'scholar') {
        scholarBowAtRef.current = nowSec
        if (zone === 'scroll') {
          colophonToggleOffsetRef.current = !colophonToggleOffsetRef.current
        }
      } else if (zone === 'crane') {
        craneFlutterAtRef.current = nowSec
      } else if (zone === 'beads') {
        cordPluckAtRef.current = nowSec
        unlockGongAudio()
        playWoodenBeadClack()
      }
    }

    canvas.addEventListener('pointermove', onPointerMove)
    canvas.addEventListener('pointerleave', onPointerLeave)
    canvas.addEventListener('pointerdown', onPointerDown)

    // Cached timezone formatter & per-second HMS cache (zero GC churn at 60fps)
    let cachedTz = ''
    let tzFormatter: Intl.DateTimeFormat | null = null
    let lastSecondEpoch = -1
    let cachedHms: HmsTime = { h24: 0, m: 0, s: 0, month: 1, day: 1 }
    let lastChimedEpoch = Math.floor(Date.now() / 1000)

    // Smoothly damped state for dim-lamp wick, pointer parallax, and frame dt
    let smoothDim = dimModeRef.current ? 1 : 0
    let smoothLampX = 0
    let smoothLampY = 0
    let lastPerfSec = performance.now() / 1000

    let rafId = 0
    let isDisposed = false
    let isVisible = !document.hidden

    const drawFrame = () => {
      if (isDisposed) return

      const nowMs = Date.now()
      const perfSec = performance.now() / 1000
      const dt = Math.min(0.1, Math.max(0.001, perfSec - lastPerfSec))
      lastPerfSec = perfSec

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
              month: '2-digit',
              day: '2-digit',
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

      // Smoothly damp dim-lamp transition and pointer-driven lamp parallax
      const targetDim = dimModeRef.current ? 1 : 0
      const dimStep = reducedMotion ? 1 : 1 - Math.exp(-5.5 * dt)
      smoothDim += (targetDim - smoothDim) * dimStep
      if (Math.abs(targetDim - smoothDim) < 0.002) smoothDim = targetDim

      const lampFollow = reducedMotion ? 0 : 1 - Math.exp(-4.2 * dt)
      smoothLampX += (pointerTargetRef.current.x - smoothLampX) * lampFollow
      smoothLampY += (pointerTargetRef.current.y - smoothLampY) * lampFollow

      // Trigger layered soundscape right on crane beak impact (f = 0.04)
      const mode = chimeModeRef.current
      const isMinuteTurn = cachedHms.s === 0
      const isHourTurn = isMinuteTurn && cachedHms.m === 0
      const isTenSec = cachedHms.s > 0 && cachedHms.s % 10 === 0
      if (mode !== 'off' && subSec >= 0.04 && lastChimedEpoch !== secEpoch) {
        lastChimedEpoch = secEpoch
        if (mode === 'minute') {
          if (isHourTurn) {
            playSoftGongStrike('hour')
          } else if (isMinuteTurn) {
            playSoftGongStrike('minute')
          }
        } else if (mode === 'rhythm') {
          if (isHourTurn) {
            playSoftGongStrike('hour')
          } else if (isMinuteTurn) {
            playSoftGongStrike('minute')
          } else if (showSecondsRef.current) {
            if (isTenSec) {
              playSoftGongStrike('ten')
            } else {
              playWoodenBeadClack()
            }
          }
        } else if (mode === 'gong') {
          if (showSecondsRef.current || isMinuteTurn) {
            playSoftGongStrike(
              isHourTurn
                ? 'hour'
                : isMinuteTurn
                  ? 'minute'
                  : isTenSec
                    ? 'ten'
                    : 'normal',
            )
          }
        }
      } else if (mode === 'off') {
        lastChimedEpoch = secEpoch
      }

      // Compute tactile interactive envelopes (manual gong strike, scholar bow, crane flutter, bead pluck)
      let manualSwing = 0
      let manualRippleT = -1
      const gongAge = perfSec - manualGongAtRef.current
      if (!reducedMotion && gongAge >= 0 && gongAge < 1.5) {
        manualSwing = 0.19 * Math.exp(-4.2 * gongAge) * Math.sin(18.5 * gongAge)
        if (gongAge < 0.85) {
          manualRippleT = gongAge / 0.85
        }
      }

      let scholarBow = 0
      const bowAge = perfSec - scholarBowAtRef.current
      if (!reducedMotion && bowAge >= 0 && bowAge < 0.85) {
        scholarBow = Math.sin((bowAge / 0.85) * Math.PI)
      }
      if (!reducedMotion && isHourTurn && subSec < 0.9) {
        scholarBow = Math.max(scholarBow, Math.sin((subSec / 0.9) * Math.PI) * 1.1)
      }

      let extraFlutter = 0
      const flutterAge = perfSec - craneFlutterAtRef.current
      if (!reducedMotion && flutterAge >= 0 && flutterAge < 0.85) {
        const u = flutterAge / 0.85
        extraFlutter = Math.sin(u * Math.PI * 2) * 0.28 * (1 - u)
      }

      let cordPluck = 0
      const pluckAge = perfSec - cordPluckAtRef.current
      if (!reducedMotion && pluckAge >= 0 && pluckAge < 0.9) {
        cordPluck = 9.5 * Math.exp(-5.0 * pluckAge) * Math.sin(28 * pluckAge)
      }

      // Compute gentle multi-harmonic oil-lamp brightness flicker (softer & warmer in candlelit dim mode)
      const flickerAmp = lerp(1.0, 0.72, smoothDim)
      const flicker = reducedMotion
        ? 1.0
        : 1.0 +
          flickerAmp *
            (0.015 * Math.sin(tSec * 2.15) +
              0.01 * Math.sin(tSec * 5.2 + 1.1) +
              0.006 * Math.sin(tSec * 8.7 + 2.4))
      const ambientDx = reducedMotion ? 0 : Math.sin(tSec * 1.1) * 5.5
      const ambientDy = reducedMotion ? 0 : Math.cos(tSec * 1.55) * 4.0

      // Full-bleed edge-to-edge viewport rendering in fullscreen; fixed 1200x750 theatre box in card preview
      const fullBleed = isFullscreenRef.current
      const viewW = fullBleed ? canvas.width / currentDpr : STAGE_W
      const viewH = fullBleed ? canvas.height / currentDpr : STAGE_H
      const frameT = fullBleed
        ? Math.max(16, Math.min(34, Math.round(Math.min(viewW, viewH) * 0.028)))
        : FRAME_T
      const innerW = Math.max(100, viewW - frameT * 2)
      const innerH = Math.max(100, viewH - frameT * 2)

      const lampDx = ambientDx + smoothLampX * Math.min(54, innerW * 0.055)
      const lampDy = ambientDy + smoothLampY * Math.min(34, innerH * 0.05)
      const parallaxX = reducedMotion ? 0 : smoothLampX * 6
      const parallaxY = reducedMotion ? 0 : smoothLampY * 4
      const showColophon = showDateRef.current !== colophonToggleOffsetRef.current

      ctx.save()
      if (fullBleed) {
        ctx.setTransform(currentDpr, 0, 0, currentDpr, 0, 0)
      } else {
        ctx.setTransform(canvas.width / STAGE_W, 0, 0, canvas.height / STAGE_H, 0, 0)
      }
      ctx.globalCompositeOperation = 'source-over'
      ctx.globalAlpha = 1

      // 1. Backlit linen screen with oil lamp / candlelit dim glow & flicker spanning the full aperture
      drawBacklitLinenScreen(
        ctx,
        linenPattern,
        flicker,
        lampDx,
        lampDy,
        smoothDim,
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
        const offsetX =
          frameT + (innerW - SCREEN_W * puppetScale) * 0.5 - SCREEN_X * puppetScale
        const offsetY = isPortrait
          ? frameT + (innerH - SCREEN_H * puppetScale) * 0.46 - SCREEN_Y * puppetScale
          : frameT + innerH - (SCREEN_Y + SCREEN_H) * puppetScale
        const leftEdgeStageX = (frameT - offsetX) / puppetScale
        const rightEdgeStageX = (frameT + innerW - offsetX) / puppetScale
        const bottomEdgeStageY = (frameT + innerH - offsetY) / puppetScale

        transformRef.current = {
          viewW,
          viewH,
          offsetX,
          offsetY,
          puppetScale,
          fullBleed: true,
        }

        ctx.save()
        ctx.translate(offsetX, offsetY)
        ctx.scale(puppetScale, puppetScale)

        drawScenery(
          ctx,
          tSec,
          sceneRef.current,
          parallaxX,
          parallaxY,
          leftEdgeStageX,
          rightEdgeStageX,
          bottomEdgeStageY,
          isPortrait,
        )
        ctx.save()
        ctx.translate(parallaxX * 0.35, parallaxY * 0.25)
        if (showSecondsRef.current) {
          drawBeadCounter(ctx, cachedHms.s, subSec, reducedMotion, cordPluck)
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
          cachedHms.month,
          cachedHms.day,
          showColophon,
          scholarBow,
        )
        drawGongAndStand(
          ctx,
          cachedHms.m,
          cachedHms.s,
          subSec,
          showSecondsRef.current,
          reducedMotion,
          manualSwing,
          manualRippleT,
        )
        drawCranePuppet(
          ctx,
          cachedHms.m,
          cachedHms.s,
          subSec,
          tSec,
          showSecondsRef.current,
          reducedMotion,
          extraFlutter,
        )
        ctx.restore()
        ctx.restore()
      } else {
        transformRef.current = {
          viewW: STAGE_W,
          viewH: STAGE_H,
          offsetX: 0,
          offsetY: 0,
          puppetScale: 1,
          fullBleed: false,
        }

        drawScenery(ctx, tSec, sceneRef.current, parallaxX, parallaxY)
        ctx.save()
        ctx.translate(parallaxX * 0.35, parallaxY * 0.25)
        if (showSecondsRef.current) {
          drawBeadCounter(ctx, cachedHms.s, subSec, reducedMotion, cordPluck)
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
          cachedHms.month,
          cachedHms.day,
          showColophon,
          scholarBow,
        )
        drawGongAndStand(
          ctx,
          cachedHms.m,
          cachedHms.s,
          subSec,
          showSecondsRef.current,
          reducedMotion,
          manualSwing,
          manualRippleT,
        )
        drawCranePuppet(
          ctx,
          cachedHms.m,
          cachedHms.s,
          subSec,
          tSec,
          showSecondsRef.current,
          reducedMotion,
          extraFlutter,
        )
        ctx.restore()
      }

      ctx.restore()

      // 3. Subtle drifting warm lamplight dust motes across the full linen screen
      if (!reducedMotion) {
        ctx.save()
        ctx.globalCompositeOperation = 'lighter'
        const moteSpanX = Math.max(120, innerW - 220)
        const moteSpanY = Math.max(100, innerH * 0.55)
        const moteOpacity = lerp(0.16, 0.11, smoothDim)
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
          ctx.fillStyle = `rgba(255, 224, 152, ${(pulse * moteOpacity).toFixed(3)})`
          ctx.fill()
        }
        ctx.restore()
      }

      // 4. Intimate candlelit radial vignette in dim mode (replaces flat dark overlay!)
      if (smoothDim > 0.005) {
        const vx = frameT + innerW * 0.5 + lampDx
        const vy = frameT + innerH * 0.53 + lampDy
        const vr = Math.hypot(innerW * 0.58, innerH * 0.58)
        const vig = ctx.createRadialGradient(
          vx,
          vy,
          Math.min(innerW, innerH) * 0.18,
          vx,
          vy,
          vr,
        )
        vig.addColorStop(0, `rgba(28, 12, 3, ${(0.06 * smoothDim).toFixed(3)})`)
        vig.addColorStop(0.55, `rgba(22, 9, 2, ${(0.22 * smoothDim).toFixed(3)})`)
        vig.addColorStop(1, `rgba(12, 5, 1, ${(0.64 * smoothDim).toFixed(3)})`)
        ctx.fillStyle = vig
        ctx.fillRect(frameT, frameT, innerW, innerH)
      }

      // 5. Blit offscreen-cached dark carved wooden proscenium frame (zero per-frame vector redraw!)
      ctx.globalCompositeOperation = 'source-over'
      const cachedFrame = getCachedFrame(
        canvas.width,
        canvas.height,
        viewW,
        viewH,
        frameT,
        fullBleed,
        currentDpr,
      )
      if (cachedFrame) {
        ctx.setTransform(1, 0, 0, 1, 0, 0)
        ctx.drawImage(cachedFrame, 0, 0)
      } else {
        drawTheatreFrame(ctx, viewW, viewH, frameT)
      }

      ctx.restore()
    }

    paintCurrentFrame = drawFrame

    const renderFrame = () => {
      if (isDisposed || !isVisible) {
        rafId = 0
        return
      }
      drawFrame()
      if (!isDisposed && isVisible) {
        rafId = window.requestAnimationFrame(renderFrame)
      }
    }

    const stopVisibilityObserver = observeElementVisibility(
      container,
      (visible) => {
        isVisible = visible
        if (!visible) {
          if (rafId !== 0) {
            window.cancelAnimationFrame(rafId)
            rafId = 0
          }
        } else if (!isDisposed && rafId === 0) {
          // Sync chime epoch on return so we never burst stale chimes
          lastChimedEpoch = Math.floor(Date.now() / 1000)
          lastPerfSec = performance.now() / 1000
          rafId = window.requestAnimationFrame(renderFrame)
        }
      },
    )

    if (isVisible) {
      rafId = window.requestAnimationFrame(renderFrame)
    }

    return () => {
      isDisposed = true
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId)
      }
      stopVisibilityObserver()
      stopDprObserver()
      window.removeEventListener('resize', syncCanvasSize)
      canvas.removeEventListener('pointermove', onPointerMove)
      canvas.removeEventListener('pointerleave', onPointerLeave)
      canvas.removeEventListener('pointerdown', onPointerDown)
      resizeObserver?.disconnect()
      if (mediaQuery && typeof mediaQuery.removeEventListener === 'function') {
        mediaQuery.removeEventListener('change', onMotionChange)
      }
      frameCacheCanvas = null
    }
  }, [])

  const sizeClass = isFullscreen
    ? 'h-full w-full'
    : fitViewport
      ? scale === 'giant'
        ? 'aspect-[16/10] w-full max-w-[1040px] lg:max-w-[min(1040px,calc((100svh-18.5rem)*1.6))]'
        : scale === 'large'
          ? 'aspect-[16/10] w-full max-w-[860px] lg:max-w-[min(860px,calc((100svh-19.5rem)*1.6))]'
          : 'aspect-[16/10] w-full max-w-[660px] lg:max-w-[min(660px,calc((100svh-21rem)*1.6))]'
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
