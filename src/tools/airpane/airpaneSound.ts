type ChimeKind = 'connect' | 'offer' | 'complete'

let sharedAudioCtx: AudioContext | null = null

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  if (sharedAudioCtx) return sharedAudioCtx
  try {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return null
    sharedAudioCtx = new Ctor()
    return sharedAudioCtx
  } catch {
    return null
  }
}

/**
 * Call synchronously inside user click/tap gestures so Safari/iOS unlocks Web Audio.
 */
export function unlockAirPaneAudio(): void {
  const ctx = getAudioContext()
  if (!ctx) return
  try {
    const state = ctx.state as string
    if (state === 'suspended' || state === 'interrupted') {
      void ctx.resume()
    }
  } catch {
    // Ignore audio policy restrictions
  }
}

export function playAirPaneChime(kind: ChimeKind, enabled: boolean): void {
  if (!enabled) return
  const ctx = getAudioContext()
  if (!ctx) return
  try {
    const state = ctx.state as string
    if (state === 'suspended' || state === 'interrupted') {
      void ctx.resume()
    }
    const now = ctx.currentTime
    const notes: Array<{ freq: number; delay: number; dur: number; gain: number }> =
      kind === 'connect'
        ? [
            { freq: 523.25, delay: 0, dur: 0.11, gain: 0.06 },
            { freq: 659.25, delay: 0.08, dur: 0.16, gain: 0.06 },
          ]
        : kind === 'offer'
          ? [
              { freq: 587.33, delay: 0, dur: 0.1, gain: 0.06 },
              { freq: 783.99, delay: 0.1, dur: 0.14, gain: 0.07 },
            ]
          : [
              { freq: 659.25, delay: 0, dur: 0.09, gain: 0.05 },
              { freq: 880, delay: 0.07, dur: 0.18, gain: 0.06 },
            ]

    for (const note of notes) {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(note.freq, now + note.delay)
      gain.gain.setValueAtTime(0.0001, now + note.delay)
      gain.gain.exponentialRampToValueAtTime(note.gain, now + note.delay + 0.015)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + note.delay + note.dur)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(now + note.delay)
      osc.stop(now + note.delay + note.dur + 0.02)
    }
  } catch {
    // Ignore Web Audio errors on restricted devices
  }
}
