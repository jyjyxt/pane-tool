type ChimeKind = 'connect' | 'offer' | 'complete' | 'text'

let sharedAudioCtx: AudioContext | null = null
let unlockInstalled = false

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

/**
 * Install a passive one-time document gesture hook so desktop hosts (which auto-open QR
 * without requiring a button click) still unlock Web Audio as soon as the user clicks or types.
 */
export function installAirPaneAudioUnlock(): () => void {
  if (typeof window === 'undefined' || unlockInstalled) return () => {}
  unlockInstalled = true
  const onGesture = () => {
    unlockAirPaneAudio()
    if (sharedAudioCtx && (sharedAudioCtx.state as string) === 'running') {
      window.removeEventListener('pointerdown', onGesture, true)
      window.removeEventListener('keydown', onGesture, true)
      unlockInstalled = false
    }
  }
  window.addEventListener('pointerdown', onGesture, true)
  window.addEventListener('keydown', onGesture, true)
  return () => {
    window.removeEventListener('pointerdown', onGesture, true)
    window.removeEventListener('keydown', onGesture, true)
    unlockInstalled = false
  }
}

export function triggerAirPaneHaptic(pattern: number | number[] = [35, 30, 55]): void {
  if (typeof navigator === 'undefined') return
  try {
    if (typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern)
    }
  } catch {
    // Ignore vibration restrictions on Safari/desktop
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
            { freq: 523.25, delay: 0, dur: 0.12, gain: 0.12 },
            { freq: 659.25, delay: 0.08, dur: 0.18, gain: 0.13 },
          ]
        : kind === 'offer'
          ? [
              { freq: 587.33, delay: 0, dur: 0.11, gain: 0.14 },
              { freq: 783.99, delay: 0.1, dur: 0.16, gain: 0.15 },
            ]
          : kind === 'text'
            ? [
                { freq: 659.25, delay: 0, dur: 0.09, gain: 0.13 },
                { freq: 987.77, delay: 0.08, dur: 0.16, gain: 0.14 },
              ]
            : [
                { freq: 659.25, delay: 0, dur: 0.09, gain: 0.13 },
                { freq: 880, delay: 0.07, dur: 0.11, gain: 0.14 },
                { freq: 1046.5, delay: 0.14, dur: 0.2, gain: 0.14 },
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
