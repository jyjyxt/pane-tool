/**
 * Synthesized offline Web Audio effects for random & chance tools.
 * Zero external audio assets required; gracefully no-ops when muted or unavailable.
 */

let sharedCtx: AudioContext | null = null

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null
  try {
    if (sharedCtx && sharedCtx.state === 'closed') {
      sharedCtx = null
    }
    if (!sharedCtx) {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext
      if (!AudioCtor) return null
      sharedCtx = new AudioCtor()
    }
    if (sharedCtx.state !== 'running') {
      const resumeResult = sharedCtx.resume()
      if (resumeResult && typeof resumeResult.catch === 'function') {
        void resumeResult.catch(() => {})
      }
    }
    return sharedCtx
  } catch {
    return null
  }
}

function scheduleTone(
  ctx: AudioContext,
  freq: number,
  offset: number,
  duration: number,
  type: OscillatorType,
  gainPeak: number,
  freqEnd?: number,
) {
  try {
    const start = ctx.currentTime + offset
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, start)
    if (freqEnd !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), start + duration)
    }

    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.exponentialRampToValueAtTime(Math.max(0.001, gainPeak), start + 0.008)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration)

    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(start)
    osc.stop(start + duration + 0.02)
  } catch {
    // Gracefully no-op if Web Audio node scheduling fails
  }
}

function scheduleNoiseClick(
  ctx: AudioContext,
  offset: number,
  duration: number,
  filterFreq: number,
  gainPeak: number,
) {
  try {
    const length = Math.max(1, Math.floor(ctx.sampleRate * duration))
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < length; i++) {
      const env = 1 - i / length
      data[i] = (Math.random() * 2 - 1) * env * env
    }

    const src = ctx.createBufferSource()
    src.buffer = buffer

    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = filterFreq
    filter.Q.value = 2.4

    const gain = ctx.createGain()
    gain.gain.value = gainPeak

    src.connect(filter)
    filter.connect(gain)
    gain.connect(ctx.destination)
    src.start(ctx.currentTime + offset)
  } catch {
    // Gracefully no-op if Web Audio node scheduling fails
  }
}

export function playDiceRollSound(muted = false): void {
  if (muted) return
  const ctx = getCtx()
  if (!ctx) return
  // Short sequence of wooden clatter taps
  const offsets = [0, 0.055, 0.11, 0.175, 0.25]
  offsets.forEach((off, idx) => {
    scheduleNoiseClick(ctx, off, 0.045, 950 + idx * 180, 0.22 - idx * 0.025)
    scheduleTone(ctx, 240 + idx * 45, off, 0.035, 'triangle', 0.07, 130)
  })
}

export function playCoinFlipSound(muted = false): void {
  if (muted) return
  const ctx = getCtx()
  if (!ctx) return
  // Crisp metallic coin ping + harmonic shimmer
  scheduleTone(ctx, 1820, 0, 0.28, 'sine', 0.14, 1780)
  scheduleTone(ctx, 3640, 0, 0.2, 'triangle', 0.06, 3520)
  scheduleTone(ctx, 2460, 0.04, 0.18, 'sine', 0.05)
}

export function playWheelTickSound(muted = false, speedRatio = 0.5): void {
  if (muted) return
  const ctx = getCtx()
  if (!ctx) return
  const freq = 520 + Math.min(1, Math.max(0, speedRatio)) * 420
  scheduleTone(ctx, freq, 0, 0.028, 'triangle', 0.08, freq * 0.65)
}

export function playCardDealSound(muted = false): void {
  if (muted) return
  const ctx = getCtx()
  if (!ctx) return
  scheduleNoiseClick(ctx, 0, 0.055, 2200, 0.16)
}

export function playWinFanfareSound(muted = false): void {
  if (muted) return
  const ctx = getCtx()
  if (!ctx) return
  scheduleTone(ctx, 523.25, 0, 0.22, 'triangle', 0.12)
  scheduleTone(ctx, 659.25, 0.09, 0.24, 'triangle', 0.12)
  scheduleTone(ctx, 783.99, 0.18, 0.26, 'triangle', 0.13)
  scheduleTone(ctx, 1046.5, 0.28, 0.55, 'sine', 0.15)
}

export function playOracleChimeSound(muted = false): void {
  if (muted) return
  const ctx = getCtx()
  if (!ctx) return
  scheduleTone(ctx, 440, 0, 0.65, 'sine', 0.1)
  scheduleTone(ctx, 659.25, 0.12, 0.7, 'sine', 0.09)
  scheduleTone(ctx, 880, 0.26, 0.8, 'sine', 0.08)
}
