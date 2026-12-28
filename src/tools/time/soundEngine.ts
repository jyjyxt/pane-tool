export type SoundPresetId = 'chime' | 'bell' | 'digital' | 'soft' | 'arpeggio'
export type CueKind = 'tick' | 'go' | 'rest' | 'done'
export type AmbientSoundKind = 'off' | 'brown' | 'rain' | 'wind'

let sharedAudioCtx: AudioContext | null = null
const activeToneNodes = new Set<{ osc: OscillatorNode; gain: GainNode }>()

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
 * Ultra-short mechanical detent click for rotary dial minute ticks.
 * Safe no-op when AudioContext is unavailable or volume <= 0.
 */
export function playDialDetent(volume = 0.35, major = false): void {
  const ctx = getAudioContext()
  if (!ctx || ctx.state !== 'running' || volume <= 0) return
  try {
    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()

    osc.type = 'triangle'
    const baseFreq = major ? 1280 : 940
    osc.frequency.setValueAtTime(baseFreq, now)
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.42, now + 0.016)

    const peak = Math.min(1, Math.max(0, volume)) * (major ? 0.14 : 0.09)
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.linearRampToValueAtTime(Math.max(0.001, peak), now + 0.002)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.018)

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
    osc.stop(now + 0.022)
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
