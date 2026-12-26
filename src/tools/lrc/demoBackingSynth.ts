/* ============================================================================
   WAVEFORM PEAK EXTRACTION & PURE PCM DEMO BACKING TRACK SYNTHESIZER (100 BPM)
   ============================================================================ */

export const WAVEFORM_BUCKETS = 640

export function extractPeaksFromChannel(
  data: Float32Array,
  bucketCount = WAVEFORM_BUCKETS,
): Float32Array {
  const count = Math.max(1, Math.floor(bucketCount))
  const peaks = new Float32Array(count)
  const len = data.length
  if (len === 0) return peaks

  for (let i = 0; i < count; i++) {
    const start = Math.floor((i * len) / count)
    const end = Math.min(len, Math.max(start + 1, Math.floor(((i + 1) * len) / count)))
    let maxVal = 0
    for (let j = start; j < end; j++) {
      const v = Math.abs(data[j])
      if (v > maxVal) maxVal = v
    }
    peaks[i] = maxVal
  }
  return peaks
}

export function extractPeaksFromAudioBuffer(
  buffer: AudioBuffer,
  bucketCount = WAVEFORM_BUCKETS,
): Float32Array {
  const count = Math.max(1, Math.floor(bucketCount))
  const ch0 = buffer.getChannelData(0)
  if (buffer.numberOfChannels === 1) {
    return extractPeaksFromChannel(ch0, count)
  }
  const ch1 = buffer.getChannelData(1)
  const peaks = new Float32Array(count)
  const len = buffer.length
  if (len === 0) return peaks

  for (let i = 0; i < count; i++) {
    const start = Math.floor((i * len) / count)
    const end = Math.min(len, Math.max(start + 1, Math.floor(((i + 1) * len) / count)))
    let maxVal = 0
    for (let j = start; j < end; j++) {
      const v = Math.max(Math.abs(ch0[j]), Math.abs(ch1[j]))
      if (v > maxVal) maxVal = v
    }
    peaks[i] = maxVal
  }
  return peaks
}

export function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12)
}

export function encodeStereoWav16(
  left: Float32Array,
  right: Float32Array,
  sampleRate: number,
): Blob {
  const numFrames = Math.min(left.length, right.length)
  const numChannels = 2
  const bytesPerSample = 2
  const blockAlign = numChannels * bytesPerSample
  const dataSize = numFrames * blockAlign
  const buffer = new ArrayBuffer(44 + dataSize)
  const view = new DataView(buffer)

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i))
    }
  }

  writeStr(0, 'RIFF')
  view.setUint32(4, 36 + dataSize, true)
  writeStr(8, 'WAVE')
  writeStr(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true) // PCM
  view.setUint16(22, numChannels, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * blockAlign, true)
  view.setUint16(32, blockAlign, true)
  view.setUint16(34, 16, true)
  writeStr(36, 'data')
  view.setUint32(40, dataSize, true)

  let offset = 44
  for (let i = 0; i < numFrames; i++) {
    const l = Math.max(-1, Math.min(1, left[i]))
    const r = Math.max(-1, Math.min(1, right[i]))
    view.setInt16(offset, l < 0 ? l * 0x8000 : l * 0x7fff, true)
    offset += 2
    view.setInt16(offset, r < 0 ? r * 0x8000 : r * 0x7fff, true)
    offset += 2
  }

  return new Blob([buffer], { type: 'audio/wav' })
}

export function synthesizeDemoBackingTrack(): {
  blob: Blob
  durationSec: number
  sampleRate: number
  peaks: Float32Array
} {
  // 100 BPM: 1 beat = 0.6s, 1 bar = 2.4s, 10 bars = 24.0s
  const sampleRate = 44100
  const beatSec = 0.6
  const barSec = beatSec * 4
  const totalBars = 10
  const durationSec = barSec * totalBars // 24.0s
  const totalFrames = Math.floor(durationSec * sampleRate)

  const left = new Float32Array(totalFrames)
  const right = new Float32Array(totalFrames)

  // Warm lo-fi / electric piano chord progression across 10 bars
  const chords: Array<{ bass: number; notes: number[]; arp: number[] }> = [
    { bass: 48, notes: [60, 64, 67, 71], arp: [72, 76, 79, 76] }, // Bar 0: Cmaj7 (Intro)
    { bass: 48, notes: [60, 64, 67, 71], arp: [76, 79, 83, 79] }, // Bar 1: Cmaj7
    { bass: 45, notes: [57, 60, 64, 67], arp: [72, 76, 79, 76] }, // Bar 2: Am7
    { bass: 41, notes: [57, 60, 64, 65], arp: [72, 76, 77, 76] }, // Bar 3: Fmaj7
    { bass: 43, notes: [59, 62, 65, 67], arp: [74, 77, 79, 77] }, // Bar 4: G7
    { bass: 40, notes: [59, 62, 64, 67], arp: [76, 79, 83, 79] }, // Bar 5: Em7
    { bass: 45, notes: [57, 60, 64, 67], arp: [72, 76, 79, 74] }, // Bar 6: Am7
    { bass: 50, notes: [60, 62, 65, 69], arp: [74, 77, 81, 77] }, // Bar 7: Dm7
    { bass: 43, notes: [59, 62, 65, 67], arp: [74, 79, 83, 79] }, // Bar 8: G7
    { bass: 48, notes: [60, 64, 67, 71], arp: [76, 79, 84, 79] }, // Bar 9: Cmaj7 (Outro)
  ]

  // Deterministic pseudo-noise generator for soft brush hi-hat / snare
  let rng = 0x1a2b3c4d
  const nextNoise = () => {
    rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0
    return (rng / 0xffffffff) * 2 - 1
  }

  for (let bar = 0; bar < totalBars; bar++) {
    const chord = chords[bar]
    const barStartSec = bar * barSec
    const barStartIdx = Math.floor(barStartSec * sampleRate)
    const barEndIdx = Math.min(totalFrames, Math.floor((barStartSec + barSec) * sampleRate))

    // 1. Electric Piano Warm Pad Chord (sustained per bar with slight stereo spread)
    for (let nIdx = 0; nIdx < chord.notes.length; nIdx++) {
      const freq = midiToHz(chord.notes[nIdx])
      const pan = -0.35 + (nIdx / Math.max(1, chord.notes.length - 1)) * 0.7
      const gainL = Math.cos(((pan + 1) * Math.PI) / 4) * 0.11
      const gainR = Math.sin(((pan + 1) * Math.PI) / 4) * 0.11

      for (let i = barStartIdx; i < barEndIdx; i++) {
        const t = (i - barStartIdx) / sampleRate
        const attack = Math.min(1, t / 0.025)
        const decay = Math.exp(-t * 1.15)
        const release = t > barSec - 0.12 ? Math.max(0, (barSec - t) / 0.12) : 1
        const env = attack * decay * release
        const w = 2 * Math.PI * freq * t
        const sig =
          (Math.sin(w) +
            0.3 * Math.sin(2 * w) * Math.exp(-t * 3.0) +
            0.1 * Math.sin(3 * w) * Math.exp(-t * 5.0)) *
          env
        left[i] += sig * gainL
        right[i] += sig * gainR
      }
    }

    // 2. Warm Sub-Bass on beats 1 and 3
    const bassFreq = midiToHz(chord.bass)
    for (const beatOffset of [0, 2]) {
      const noteStart = Math.floor((barStartSec + beatOffset * beatSec) * sampleRate)
      const noteLen = Math.floor(beatSec * 1.85 * sampleRate)
      const noteEnd = Math.min(totalFrames, noteStart + noteLen)
      for (let i = noteStart; i < noteEnd; i++) {
        const t = (i - noteStart) / sampleRate
        const env = Math.min(1, t / 0.015) * Math.exp(-t * 2.1)
        const w = 2 * Math.PI * bassFreq * t
        const sig = (Math.sin(w) * 0.22 + Math.sin(2 * w) * 0.05) * env
        left[i] += sig
        right[i] += sig
      }
    }

    // 3. Gentle Bell Pluck Arpeggio (4 quarter notes per bar)
    for (let beat = 0; beat < 4; beat++) {
      const noteMidi = chord.arp[beat]
      const freq = midiToHz(noteMidi)
      const startIdx = Math.floor((barStartSec + beat * beatSec) * sampleRate)
      const len = Math.floor(beatSec * 0.9 * sampleRate)
      const endIdx = Math.min(totalFrames, startIdx + len)
      const pan = beat % 2 === 0 ? -0.45 : 0.45
      const gL = Math.cos(((pan + 1) * Math.PI) / 4) * (bar === 0 ? 0.06 : 0.085)
      const gR = Math.sin(((pan + 1) * Math.PI) / 4) * (bar === 0 ? 0.06 : 0.085)
      for (let i = startIdx; i < endIdx; i++) {
        const t = (i - startIdx) / sampleRate
        const env = Math.min(1, t / 0.008) * Math.exp(-t * 5.2)
        const w = 2 * Math.PI * freq * t
        const sig = (Math.sin(w) + 0.25 * Math.sin(2 * w)) * env
        left[i] += sig * gL
        right[i] += sig * gR
      }
    }

    // 4. Rhythm Section (Kick on 1 & 3, Soft Snare on 2 & 4, 8th-note Hi-hat)
    for (let step = 0; step < 8; step++) {
      const stepSec = barStartSec + step * (beatSec / 2)
      const startIdx = Math.floor(stepSec * sampleRate)

      // Kick drum on steps 0 and 4 (skip outro last beat)
      if ((step === 0 || step === 4) && !(bar === totalBars - 1 && step === 4)) {
        const kickLen = Math.floor(0.18 * sampleRate)
        const endIdx = Math.min(totalFrames, startIdx + kickLen)
        let phase = 0
        for (let i = startIdx; i < endIdx; i++) {
          const t = (i - startIdx) / sampleRate
          const freq = 46 + 108 * Math.exp(-t * 28)
          phase += (2 * Math.PI * freq) / sampleRate
          const env = Math.min(1, t / 0.003) * Math.exp(-t * 17)
          const sig = Math.sin(phase) * env * 0.34
          left[i] += sig
          right[i] += sig
        }
      }

      // Soft snare on steps 2 and 6 (active on bars 1..8)
      if ((step === 2 || step === 6) && bar >= 1 && bar <= totalBars - 2) {
        const snareLen = Math.floor(0.13 * sampleRate)
        const endIdx = Math.min(totalFrames, startIdx + snareLen)
        for (let i = startIdx; i < endIdx; i++) {
          const t = (i - startIdx) / sampleRate
          const env = Math.exp(-t * 26)
          const tone = Math.sin(2 * Math.PI * 190 * t) * Math.exp(-t * 32) * 0.09
          const brush = nextNoise() * env * 0.11
          const sig = tone + brush
          left[i] += sig * 0.95
          right[i] += sig * 1.05
        }
      }

      // Subtle hi-hat on every 8th note (except very end)
      if (!(bar === totalBars - 1 && step >= 4)) {
        const hatLen = Math.floor(0.045 * sampleRate)
        const endIdx = Math.min(totalFrames, startIdx + hatLen)
        const accent = step % 2 === 0 ? 0.055 : 0.032
        let prev = 0
        for (let i = startIdx; i < endIdx; i++) {
          const t = (i - startIdx) / sampleRate
          const raw = nextNoise()
          const hp = raw - prev * 0.85
          prev = raw
          const sig = hp * Math.exp(-t * 68) * accent
          left[i] += sig * 0.85
          right[i] += sig * 1.15
        }
      }
    }
  }

  // Gentle master fade-in & fade-out + soft limiter
  const fadeOutFrames = Math.floor(1.4 * sampleRate)
  const fadeInFrames = Math.floor(0.04 * sampleRate)
  for (let i = 0; i < totalFrames; i++) {
    let gain = 1
    if (i < fadeInFrames) gain = i / fadeInFrames
    else if (i > totalFrames - fadeOutFrames) gain = (totalFrames - i) / fadeOutFrames
    left[i] = Math.tanh(left[i] * gain * 1.15) * 0.92
    right[i] = Math.tanh(right[i] * gain * 1.15) * 0.92
  }

  const monoMix = new Float32Array(totalFrames)
  for (let i = 0; i < totalFrames; i++) {
    monoMix[i] = Math.max(Math.abs(left[i]), Math.abs(right[i]))
  }
  const peaks = extractPeaksFromChannel(monoMix, WAVEFORM_BUCKETS)
  const blob = encodeStereoWav16(left, right, sampleRate)

  return { blob, durationSec, sampleRate, peaks }
}
