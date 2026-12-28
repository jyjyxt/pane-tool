export type SoundPresetId = 'chime' | 'bell' | 'digital' | 'soft' | 'arpeggio'
export type CueKind = 'tick' | 'go' | 'rest' | 'done'
export type AmbientSoundKind = 'off' | 'brown' | 'rain' | 'wind'

let sharedAudioCtx: AudioContext | null = null
let cachedNoiseBuffer: { ctx: AudioContext; buffer: AudioBuffer } | null = null
const activeToneNodes = new Set<{ osc: OscillatorNode; gain: GainNode }>()

function getShortNoiseBuffer(ctx: AudioContext): AudioBuffer | null {
  try {
    if (cachedNoiseBuffer && cachedNoiseBuffer.ctx === ctx) {
      return cachedNoiseBuffer.buffer
    }
    const len = Math.max(256, Math.floor((ctx.sampleRate || 44100) * 0.025))
    const buf = ctx.createBuffer(1, len, ctx.sampleRate || 44100)
    const data = buf.getChannelData(0)
    for (let i = 0; i < len; i++) {
      // Exponentially decaying impulse noise for crisp mechanical transient
      const env = Math.exp((-i / len) * 6)
      data[i] = (Math.random() * 2 - 1) * env
    }
    cachedNoiseBuffer = { ctx, buffer: buf }
    return buf
  } catch {
    return null
  }
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  try {
    if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext
      if (!AudioCtor) return null
      sharedAudioCtx = new AudioCtor()
    }
    if (sharedAudioCtx.state !== 'running') {
      void sharedAudioCtx.resume().catch(() => {})
    }
    return sharedAudioCtx
  } catch {
    return null
  }
}

/**
 * Call synchronously inside a user interaction handler (click/tap/keydown)
 * to create/resume the shared AudioContext and unlock Safari/Chrome autoplay.
 */
export function unlockAudio(): void {
  const ctx = getAudioContext()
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
    // ignore restricted AudioContext errors
  }
}

/**
 * Immediately silence and disconnect all currently scheduled/playing alarm & cue tones.
 */
export function stopAllAlarmSounds(): void {
  for (const entry of activeToneNodes) {
    try {
      if (sharedAudioCtx && sharedAudioCtx.state !== 'closed') {
        entry.gain.gain.cancelScheduledValues(sharedAudioCtx.currentTime)
        entry.gain.gain.setValueAtTime(0.0001, sharedAudioCtx.currentTime)
      }
      entry.osc.stop()
      entry.osc.disconnect()
      entry.gain.disconnect()
    } catch {
      // ignore already-stopped nodes
    }
  }
  activeToneNodes.clear()
}

function scheduleNote(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  type: OscillatorType,
  peakGain: number,
) {
  try {
    const now = ctx.currentTime + startOffset
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, now)

    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.exponentialRampToValueAtTime(Math.max(0.001, peakGain), now + 0.015)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)

    osc.connect(gain)
    gain.connect(ctx.destination)

    const entry = { osc, gain }
    activeToneNodes.add(entry)
    osc.onended = () => {
      activeToneNodes.delete(entry)
      try {
        osc.disconnect()
        gain.disconnect()
      } catch {
        // ignore disconnect errors
      }
    }

    osc.start(now)
    osc.stop(now + duration + 0.02)
  } catch {
    // ignore oscillator / scheduling errors
  }
}

export function playTonePreset(preset: SoundPresetId, volume = 0.6): void {
  const ctx = getAudioContext()
  if (!ctx || volume <= 0) return
  const v = Math.min(1, Math.max(0, volume)) * 0.35

  switch (preset) {
    case 'chime':
      scheduleNote(ctx, 523.25, 0, 0.45, 'sine', v)
      scheduleNote(ctx, 659.25, 0.14, 0.5, 'sine', v * 0.9)
      scheduleNote(ctx, 783.99, 0.28, 0.7, 'sine', v * 0.85)
      break
    case 'bell':
      scheduleNote(ctx, 880, 0, 0.9, 'sine', v)
      scheduleNote(ctx, 1760, 0, 0.55, 'triangle', v * 0.35)
      scheduleNote(ctx, 880, 0.45, 0.95, 'sine', v * 0.9)
      break
    case 'digital':
      scheduleNote(ctx, 987.77, 0, 0.11, 'square', v * 0.45)
      scheduleNote(ctx, 987.77, 0.15, 0.11, 'square', v * 0.45)
      scheduleNote(ctx, 1318.51, 0.32, 0.22, 'square', v * 0.5)
      break
    case 'soft':
      scheduleNote(ctx, 392, 0, 0.6, 'sine', v * 0.75)
      scheduleNote(ctx, 493.88, 0.22, 0.75, 'sine', v * 0.7)
      break
    case 'arpeggio':
      scheduleNote(ctx, 523.25, 0, 0.25, 'triangle', v * 0.8)
      scheduleNote(ctx, 659.25, 0.12, 0.25, 'triangle', v * 0.8)
      scheduleNote(ctx, 783.99, 0.24, 0.28, 'triangle', v * 0.85)
      scheduleNote(ctx, 1046.5, 0.36, 0.65, 'sine', v * 0.95)
      break
  }
}

export function playCue(kind: CueKind, volume = 0.6): void {
  const ctx = getAudioContext()
  if (!ctx || volume <= 0) return
  const v = Math.min(1, Math.max(0, volume)) * 0.32

  switch (kind) {
    case 'tick':
      scheduleNote(ctx, 660, 0, 0.08, 'sine', v * 0.7)
      break
    case 'go':
      scheduleNote(ctx, 783.99, 0, 0.12, 'triangle', v)
      scheduleNote(ctx, 1046.5, 0.12, 0.25, 'triangle', v)
      break
    case 'rest':
      scheduleNote(ctx, 659.25, 0, 0.14, 'sine', v * 0.9)
      scheduleNote(ctx, 440, 0.14, 0.3, 'sine', v * 0.85)
      break
    case 'done':
      playTonePreset('arpeggio', volume)
      break
  }
}

/**
 * Procedural Swiss watch-crown mechanical detent click:
 * combines a bandpass-filtered noise transient with a damped metallic/woody ping.
 * Speed subtly lifts pitch during fast spins; major 5-step ticks have deeper body.
 */
export function playDialDetent(
  volume = 0.45,
  major = false,
  speed = 1,
): void {
  const ctx = getAudioContext()
  if (!ctx || ctx.state !== 'running' || volume <= 0) return
  try {
    const now = ctx.currentTime
    const clampedVol = Math.min(1, Math.max(0, volume))
    const speedLift = Math.min(1.28, Math.max(0.92, 0.96 + speed * 0.015))

    // 1. Crisp escapement transient (bandpass noise burst, ~7ms)
    const noiseBuf = getShortNoiseBuffer(ctx)
    if (noiseBuf) {
      const noise = ctx.createBufferSource()
      noise.buffer = noiseBuf
      const filter = ctx.createBiquadFilter()
      filter.type = 'bandpass'
      filter.frequency.setValueAtTime(
        (major ? 2150 : 2850) * speedLift,
        now,
      )
      filter.Q.setValueAtTime(major ? 2.6 : 3.8, now)

      const nGain = ctx.createGain()
      const nPeak = clampedVol * (major ? 0.24 : 0.15)
      nGain.gain.setValueAtTime(Math.max(0.0005, nPeak), now)
      nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.012)

      noise.connect(filter)
      filter.connect(nGain)
      nGain.connect(ctx.destination)
      noise.onended = () => {
        try {
          noise.disconnect()
          filter.disconnect()
          nGain.disconnect()
        } catch {
          // ignore disconnect errors
        }
      }
      noise.start(now)
      noise.stop(now + 0.015)
    }

    // 2. Damped resonant body ping (~14ms)
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'triangle'
    const startFreq = (major ? 1180 : 880) * speedLift
    osc.frequency.setValueAtTime(startFreq, now)
    osc.frequency.exponentialRampToValueAtTime(startFreq * 0.36, now + 0.015)

    const peak = clampedVol * (major ? 0.14 : 0.085)
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.linearRampToValueAtTime(Math.max(0.001, peak), now + 0.0018)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.016)

    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.onended = () => {
      try {
        osc.disconnect()
        gain.disconnect()
      } catch {
        // ignore disconnect errors
      }
    }

    osc.start(now)
    osc.stop(now + 0.02)
  } catch {
    // ignore Web Audio errors
  }
}

/**
 * Tactile mechanical shutter / toggle sound for Play/Pause button and Min/Sec mode switching.
 */
export function playMechanicalClick(
  kind: 'press' | 'switch' = 'press',
  volume = 0.4,
): void {
  const ctx = getAudioContext()
  if (!ctx || ctx.state !== 'running' || volume <= 0) return
  try {
    const now = ctx.currentTime
    const v = Math.min(1, Math.max(0, volume))

    const noiseBuf = getShortNoiseBuffer(ctx)
    if (noiseBuf) {
      const noise = ctx.createBufferSource()
      noise.buffer = noiseBuf
      const filter = ctx.createBiquadFilter()
      filter.type = 'bandpass'
      filter.frequency.setValueAtTime(kind === 'press' ? 1700 : 2500, now)
      filter.Q.setValueAtTime(2.4, now)

      const nGain = ctx.createGain()
      nGain.gain.setValueAtTime(v * (kind === 'press' ? 0.2 : 0.12), now)
      nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.014)

      noise.connect(filter)
      filter.connect(nGain)
      nGain.connect(ctx.destination)
      noise.onended = () => {
        try {
          noise.disconnect()
          filter.disconnect()
          nGain.disconnect()
        } catch {
          // ignore
        }
      }
      noise.start(now)
      noise.stop(now + 0.018)
    }

    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = kind === 'press' ? 'sine' : 'triangle'
    if (kind === 'press') {
      osc.frequency.setValueAtTime(340, now)
      osc.frequency.exponentialRampToValueAtTime(115, now + 0.028)
    } else {
      osc.frequency.setValueAtTime(1240, now)
      osc.frequency.exponentialRampToValueAtTime(740, now + 0.02)
    }

    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.linearRampToValueAtTime(v * (kind === 'press' ? 0.16 : 0.1), now + 0.002)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.03)

    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.onended = () => {
      try {
        osc.disconnect()
        gain.disconnect()
      } catch {
        // ignore
      }
    }
    osc.start(now)
    osc.stop(now + 0.034)
  } catch {
    // ignore Web Audio errors
  }
}

/**
 * Restrained warm low pulse for the final 3 seconds of a countdown.
 */
export function playCountdownTick(secondsLeft: number, volume = 0.35): void {
  const ctx = getAudioContext()
  if (!ctx || ctx.state !== 'running' || volume <= 0) return
  try {
    const now = ctx.currentTime
    const v = Math.min(1, Math.max(0, volume)) * 0.14
    const freq = secondsLeft <= 1 ? 523.25 : 440

    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(freq, now)

    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.exponentialRampToValueAtTime(Math.max(0.001, v), now + 0.008)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.085)

    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.onended = () => {
      try {
        osc.disconnect()
        gain.disconnect()
      } catch {
        // ignore
      }
    }
    osc.start(now)
    osc.stop(now + 0.095)
  } catch {
    // ignore Web Audio errors
  }
}

export type ChronoPusherKind = 'start' | 'stop' | 'lap' | 'reset'

/**
 * Procedural mechanical chronograph pusher acoustics:
 * - start: crisp two-stage column-wheel engagement click
 * - stop: solid damped hammer arrest
 * - lap: bright rattrapante split-second metallic tick
 * - reset: snappy heart-cam flyback return
 */
export function playChronoPusher(
  kind: ChronoPusherKind,
  volume = 0.45,
): void {
  const ctx = getAudioContext()
  if (!ctx || ctx.state !== 'running' || volume <= 0) return
  try {
    const now = ctx.currentTime
    const v = Math.min(1, Math.max(0, volume))
    const noiseBuf = getShortNoiseBuffer(ctx)

    const fireBurst = (
      offset: number,
      centerFreq: number,
      q: number,
      peak: number,
      dur: number,
    ) => {
      if (!noiseBuf) return
      const t = now + offset
      const noise = ctx.createBufferSource()
      noise.buffer = noiseBuf
      const filter = ctx.createBiquadFilter()
      filter.type = 'bandpass'
      filter.frequency.setValueAtTime(centerFreq, t)
      filter.Q.setValueAtTime(q, t)

      const gain = ctx.createGain()
      gain.gain.setValueAtTime(Math.max(0.0005, peak), t)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur)

      noise.connect(filter)
      filter.connect(gain)
      gain.connect(ctx.destination)
      noise.onended = () => {
        try {
          noise.disconnect()
          filter.disconnect()
          gain.disconnect()
        } catch {
          // ignore
        }
      }
      noise.start(t)
      noise.stop(t + dur + 0.004)
    }

    const firePing = (
      offset: number,
      startFreq: number,
      endFreq: number,
      type: OscillatorType,
      peak: number,
      dur: number,
    ) => {
      const t = now + offset
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = type
      osc.frequency.setValueAtTime(startFreq, t)
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t + dur)

      gain.gain.setValueAtTime(0.0001, t)
      gain.gain.linearRampToValueAtTime(Math.max(0.001, peak), t + 0.0018)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur)

      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.onended = () => {
        try {
          osc.disconnect()
          gain.disconnect()
        } catch {
          // ignore
        }
      }
      osc.start(t)
      osc.stop(t + dur + 0.005)
    }

    if (kind === 'start') {
      fireBurst(0, 2200, 2.8, v * 0.22, 0.012)
      firePing(0, 1120, 420, 'triangle', v * 0.14, 0.022)
      firePing(0.012, 1680, 920, 'sine', v * 0.1, 0.018)
    } else if (kind === 'stop') {
      fireBurst(0, 1450, 2.2, v * 0.2, 0.014)
      firePing(0, 520, 145, 'sine', v * 0.17, 0.028)
    } else if (kind === 'lap') {
      fireBurst(0, 3400, 4.2, v * 0.18, 0.01)
      firePing(0, 2080, 1180, 'triangle', v * 0.12, 0.024)
    } else {
      // reset flyback snap
      fireBurst(0, 1950, 2.5, v * 0.2, 0.016)
      firePing(0, 760, 220, 'triangle', v * 0.13, 0.026)
      fireBurst(0.026, 2600, 3.4, v * 0.14, 0.01)
    }
  } catch {
    // ignore Web Audio errors
  }
}

export class AmbientNoiseController {
  private source: AudioBufferSourceNode | null = null
  private filter: BiquadFilterNode | null = null
  private gain: GainNode | null = null
  private lfo: OscillatorNode | null = null
  private lfoGain: GainNode | null = null
  private kind: AmbientSoundKind = 'off'

  start(kind: AmbientSoundKind, volume: number): void {
    this.stop()
    this.kind = kind
    if (kind === 'off' || volume <= 0) return

    const ctx = getAudioContext()
    if (!ctx) return

    const bufferSize = ctx.sampleRate * 4
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate)
    const data = buffer.getChannelData(0)

    if (kind === 'brown') {
      let lastOut = 0
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1
        data[i] = (lastOut + 0.02 * white) / 1.02
        lastOut = data[i]
        data[i] *= 3.2
      }
    } else {
      // Pink-ish noise for rain / wind
      let b0 = 0
      let b1 = 0
      let b2 = 0
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1
        b0 = 0.99765 * b0 + white * 0.099046
        b1 = 0.963 * b1 + white * 0.2965164
        b2 = 0.57 * b2 + white * 1.0526913
        data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.14
      }
    }

    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.loop = true

    const filter = ctx.createBiquadFilter()
    if (kind === 'brown') {
      filter.type = 'lowpass'
      filter.frequency.value = 340
    } else if (kind === 'rain') {
      filter.type = 'bandpass'
      filter.frequency.value = 1150
      filter.Q.value = 0.55
    } else {
      filter.type = 'lowpass'
      filter.frequency.value = 480
      filter.Q.value = 1.6
    }

    const gain = ctx.createGain()
    const targetGain = Math.min(1, Math.max(0, volume)) * 0.24
    gain.gain.setValueAtTime(0.0001, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(
      Math.max(0.001, targetGain),
      ctx.currentTime + 0.35,
    )

    source.connect(filter)
    filter.connect(gain)
    gain.connect(ctx.destination)

    if (kind === 'wind') {
      const lfo = ctx.createOscillator()
      const lfoGain = ctx.createGain()
      lfo.frequency.value = 0.14
      lfoGain.gain.value = 210
      lfo.connect(lfoGain)
      lfoGain.connect(filter.frequency)
      lfo.start()
      this.lfo = lfo
      this.lfoGain = lfoGain
    }

    source.start()
    this.source = source
    this.filter = filter
    this.gain = gain
  }

  setVolume(volume: number): void {
    const clamped = Math.min(1, Math.max(0, volume))
    if (!this.gain || !sharedAudioCtx || sharedAudioCtx.state === 'closed') {
      if (clamped > 0 && this.kind !== 'off') {
        this.start(this.kind, clamped)
      }
      return
    }
    try {
      if (clamped <= 0) {
        this.gain.gain.setTargetAtTime(0.0001, sharedAudioCtx.currentTime, 0.05)
        return
      }
      const target = clamped * 0.24
      this.gain.gain.setTargetAtTime(
        Math.max(0.0001, target),
        sharedAudioCtx.currentTime,
        0.08,
      )
    } catch {
      // ignore gain scheduling errors
    }
  }

  getKind(): AmbientSoundKind {
    return this.kind
  }

  stop(): void {
    try {
      this.lfo?.stop()
      this.lfo?.disconnect()
      this.lfoGain?.disconnect()
      this.source?.stop()
      this.source?.disconnect()
      this.filter?.disconnect()
      this.gain?.disconnect()
    } catch {
      // ignore already-stopped nodes
    }
    this.source = null
    this.filter = null
    this.gain = null
    this.lfo = null
    this.lfoGain = null
    this.kind = 'off'
  }
}

export async function requestNotificationPermission(): Promise<
  NotificationPermission | 'unsupported'
> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported'
  }
  if (Notification.permission === 'granted') return 'granted'
  try {
    return await Notification.requestPermission()
  } catch {
    return Notification.permission
  }
}

export function notifyLocal(title: string, body: string): void {
  if (typeof window === 'undefined' || !('Notification' in window)) return
  if (Notification.permission !== 'granted') return
  try {
    new Notification(title, { body })
  } catch {
    // ignore notification errors on unsupported contexts
  }
}
