import {
  ArrowDownUp,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Download,
  Eraser,
  FileAudio,
  FileText,
  FileUp,
  Keyboard,
  ListMusic,
  Mic2,
  Music,
  Pause,
  Play,
  Plus,
  Repeat,
  RotateCcw,
  RotateCw,
  SlidersHorizontal,
  Sparkles,
  StepBack,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  Wand2,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
  ToolTextarea,
  ToolToggle,
  cn,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

/* ============================================================================
   TYPES
   ============================================================================ */

interface LyricLine {
  id: string
  timeMs: number | null
  text: string
}

interface LrcMetadata {
  title: string
  artist: string
  album: string
  offsetMs: number
}

type ExportFormat = 'lrc' | 'srt' | 'vtt' | 'txt'
type EditorTab = 'timeline' | 'raw'
type SampleId = 'synthwave' | 'lantern' | 'espresso'

interface AudioTrackInfo {
  name: string
  url: string
  durationSec: number
  sampleRate: number
  channels: number
  isDemo: boolean
  peaks: Float32Array
}

interface SamplePreset {
  id: SampleId
  label: string
  badge: string
  meta: LrcMetadata
  lines: Array<{ timeMs: number | null; text: string }>
}

/* ============================================================================
   TIME FORMATTING & PARSING HELPERS
   ============================================================================ */

function pad2(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(2, '0')
}

function pad3(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(3, '0')
}

function formatLrcTimestamp(ms: number): string {
  const clamped = Math.max(0, Math.round(ms))
  const totalCs = Math.round(clamped / 10)
  const cs = totalCs % 100
  const totalSec = Math.floor(totalCs / 100)
  const sec = totalSec % 60
  const min = Math.floor(totalSec / 60)
  return `${pad2(min)}:${pad2(sec)}.${pad2(cs)}`
}

function formatSrtTime(ms: number, sep: ',' | '.'): string {
  const clamped = Math.max(0, Math.round(ms))
  const hours = Math.floor(clamped / 3_600_000)
  const mins = Math.floor((clamped % 3_600_000) / 60_000)
  const secs = Math.floor((clamped % 60_000) / 1000)
  const millis = clamped % 1000
  return `${pad2(hours)}:${pad2(mins)}:${pad2(secs)}${sep}${pad3(millis)}`
}

function parseTimestampInput(raw: string): number | null {
  const cleaned = raw.trim().replace(/^\[|\]$/g, '').replace(',', '.')
  if (!cleaned) return null

  if (/^\d+(?:\.\d+)?$/.test(cleaned)) {
    const secs = Number.parseFloat(cleaned)
    return Number.isFinite(secs) ? Math.max(0, Math.round(secs * 1000)) : null
  }

  const parts = cleaned.split(':')
  if (parts.length === 2) {
    const mins = Number.parseInt(parts[0], 10)
    const secs = Number.parseFloat(parts[1])
    if (!Number.isFinite(mins) || !Number.isFinite(secs) || mins < 0 || secs < 0) return null
    return Math.round((mins * 60 + secs) * 1000)
  }
  if (parts.length === 3) {
    const hrs = Number.parseInt(parts[0], 10)
    const mins = Number.parseInt(parts[1], 10)
    const secs = Number.parseFloat(parts[2])
    if (
      !Number.isFinite(hrs) ||
      !Number.isFinite(mins) ||
      !Number.isFinite(secs) ||
      hrs < 0 ||
      mins < 0 ||
      secs < 0
    ) {
      return null
    }
    return Math.round((hrs * 3600 + mins * 60 + secs) * 1000)
  }
  return null
}

function parseLrcTimeTag(minStr: string, secStr: string, fracStr?: string): number {
  const mins = Number.parseInt(minStr, 10) || 0
  const secs = Number.parseInt(secStr, 10) || 0
  let ms = 0
  if (fracStr) {
    if (fracStr.length === 1) ms = Number.parseInt(fracStr, 10) * 100
    else if (fracStr.length === 2) ms = Number.parseInt(fracStr, 10) * 10
    else ms = Number.parseInt(fracStr.slice(0, 3), 10)
  }
  return Math.max(0, mins * 60_000 + secs * 1000 + ms)
}

function stripLrcTags(line: string): string {
  return line
    .replace(/\[\d{1,3}:\d{2}(?:[.:]\d{1,3})?\]/g, '')
    .replace(/<\d{1,3}:\d{2}(?:[.:]\d{1,3})?>/g, '')
    .trim()
}

function parseLyricsImport(
  content: string,
  nextId: () => string,
): { lines: LyricLine[]; meta: Partial<LrcMetadata>; format: 'lrc' | 'srt' | 'vtt' | 'txt' } {
  const normalized = content.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  const trimmed = normalized.trim()
  if (!trimmed) {
    return { lines: [], meta: {}, format: 'txt' }
  }

  // Detect SRT or WebVTT by presence of "-->"
  const hasCueArrow = /(?:^|\n)\s*\d{1,2}:\d{2}(?::\d{2})?[.,]\d{2,3}\s*-->\s*\d{1,2}:\d{2}/.test(
    normalized,
  )
  if (hasCueArrow) {
    const isVtt = trimmed.startsWith('WEBVTT')
    const blocks = normalized.split(/\n{2,}/)
    const lines: LyricLine[] = []

    for (const block of blocks) {
      const rawLines = block
        .split('\n')
        .map((l) => l.trimEnd())
        .filter((l) => l.length > 0)
      if (rawLines.length === 0) continue
      if (
        rawLines[0].startsWith('WEBVTT') ||
        rawLines[0].startsWith('NOTE') ||
        rawLines[0].startsWith('STYLE') ||
        rawLines[0].startsWith('REGION')
      ) {
        continue
      }

      const arrowIdx = rawLines.findIndex((l) => l.includes('-->'))
      if (arrowIdx === -1) continue
      const [startRaw] = rawLines[arrowIdx].split('-->')
      const startMs = parseTimestampInput(startRaw ?? '')
      if (startMs === null) continue

      const text = rawLines
        .slice(arrowIdx + 1)
        .join(' ')
        .replace(/<[^>]+>/g, '')
        .trim()

      lines.push({ id: nextId(), timeMs: startMs, text })
    }

    lines.sort((a, b) => (a.timeMs ?? 0) - (b.timeMs ?? 0))
    return { lines, meta: {}, format: isVtt ? 'vtt' : 'srt' }
  }

  // Detect LRC tags
  const timeTagRegex = /\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g
  const hasLrcTags = /\[\d{1,3}:\d{2}(?:[.:]\d{1,3})?\]/.test(normalized)
  const metaTagRegex = /^\[(ti|ar|al|offset):([^\]]*)\]$/i

  if (hasLrcTags || /^\[(ti|ar|al|offset):/im.test(normalized)) {
    const meta: Partial<LrcMetadata> = {}
    const parsedLines: LyricLine[] = []

    for (const rawLine of normalized.split('\n')) {
      const line = rawLine.trim()
      if (!line) continue

      const metaMatch = line.match(metaTagRegex)
      if (metaMatch) {
        const key = metaMatch[1].toLowerCase()
        const val = metaMatch[2].trim()
        if (key === 'ti') meta.title = val
        else if (key === 'ar') meta.artist = val
        else if (key === 'al') meta.album = val
        else if (key === 'offset') {
          const parsedOffset = Number.parseInt(val, 10)
          if (Number.isFinite(parsedOffset)) meta.offsetMs = parsedOffset
        }
        continue
      }

      // Skip other LRC metadata tags like [by:], [length:], [re:], [ve:]
      if (/^\[[a-zA-Z]{2,8}:[^\]]*\]$/.test(line)) {
        continue
      }

      const timestamps: number[] = []
      timeTagRegex.lastIndex = 0
      let match: RegExpExecArray | null
      while ((match = timeTagRegex.exec(line)) !== null) {
        timestamps.push(parseLrcTimeTag(match[1], match[2], match[3]))
      }

      const text = stripLrcTags(line)
      if (timestamps.length > 0) {
        for (const t of timestamps) {
          parsedLines.push({ id: nextId(), timeMs: t, text })
        }
      } else {
        parsedLines.push({ id: nextId(), timeMs: null, text })
      }
    }

    // Sort timed lines chronologically while preserving unsynced order at bottom
    const timed = parsedLines
      .filter((l) => l.timeMs !== null)
      .sort((a, b) => (a.timeMs ?? 0) - (b.timeMs ?? 0))
    const untimed = parsedLines.filter((l) => l.timeMs === null)
    return { lines: [...timed, ...untimed], meta, format: 'lrc' }
  }

  // Plain text lyrics
  const plainLines: LyricLine[] = normalized.split('\n').map((raw) => ({
    id: nextId(),
    timeMs: null,
    text: raw.trim(),
  }))
  return { lines: plainLines, meta: {}, format: 'txt' }
}

/* ============================================================================
   MULTI-FORMAT SERIALIZERS
   ============================================================================ */

function serializeLrc(lines: LyricLine[], meta: LrcMetadata): string {
  const out: string[] = []
  if (meta.title.trim()) out.push(`[ti:${meta.title.trim()}]`)
  if (meta.artist.trim()) out.push(`[ar:${meta.artist.trim()}]`)
  if (meta.album.trim()) out.push(`[al:${meta.album.trim()}]`)
  if (meta.offsetMs !== 0) {
    const sign = meta.offsetMs > 0 ? '+' : ''
    out.push(`[offset:${sign}${Math.round(meta.offsetMs)}]`)
  }
  if (out.length > 0 && lines.length > 0) out.push('')

  for (const line of lines) {
    if (line.timeMs !== null) {
      out.push(`[${formatLrcTimestamp(line.timeMs)}]${line.text}`)
    } else if (line.text.trim()) {
      out.push(line.text)
    }
  }
  return out.join('\n')
}

function getTimedCuesForExport(
  lines: LyricLine[],
  durationSec: number,
  offsetMs: number,
): Array<{ startMs: number; endMs: number; text: string }> {
  const timed = lines
    .filter((l): l is LyricLine & { timeMs: number } => l.timeMs !== null)
    .map((l) => ({
      timeMs: Math.max(0, l.timeMs - offsetMs),
      text: l.text,
    }))
    .sort((a, b) => a.timeMs - b.timeMs)

  const trackEndMs = durationSec > 0 ? Math.round(durationSec * 1000) : 0
  return timed.map((item, idx) => {
    const next = timed[idx + 1]
    let endMs: number
    if (next) {
      const gap = next.timeMs - item.timeMs
      endMs = gap > 120 ? next.timeMs - 60 : Math.max(item.timeMs + 250, next.timeMs)
    } else if (trackEndMs > item.timeMs + 400) {
      endMs = Math.min(trackEndMs, item.timeMs + 4500)
    } else {
      endMs = item.timeMs + 3500
    }
    return {
      startMs: item.timeMs,
      endMs: Math.max(item.timeMs + 200, endMs),
      text: item.text || '♪',
    }
  })
}

function serializeSrt(lines: LyricLine[], durationSec: number, offsetMs: number): string {
  const cues = getTimedCuesForExport(lines, durationSec, offsetMs)
  return cues
    .map(
      (cue, idx) =>
        `${idx + 1}\n${formatSrtTime(cue.startMs, ',')} --> ${formatSrtTime(cue.endMs, ',')}\n${cue.text}`,
    )
    .join('\n\n')
}

function serializeVtt(lines: LyricLine[], durationSec: number, offsetMs: number): string {
  const cues = getTimedCuesForExport(lines, durationSec, offsetMs)
  if (cues.length === 0) return 'WEBVTT\n'
  const body = cues
    .map(
      (cue, idx) =>
        `${idx + 1}\n${formatSrtTime(cue.startMs, '.')} --> ${formatSrtTime(cue.endMs, '.')}\n${cue.text}`,
    )
    .join('\n\n')
  return `WEBVTT\n\n${body}`
}

function serializePlainText(lines: LyricLine[]): string {
  return lines.map((l) => l.text).join('\n')
}

/* ============================================================================
   PURE PCM DEMO BACKING TRACK SYNTHESIZER (~24s, 100 BPM)
   ============================================================================ */

const WAVEFORM_BUCKETS = 640

function extractPeaksFromChannel(data: Float32Array, bucketCount: number): Float32Array {
  const peaks = new Float32Array(bucketCount)
  if (data.length === 0) return peaks
  const blockSize = Math.max(1, Math.floor(data.length / bucketCount))
  for (let i = 0; i < bucketCount; i++) {
    const start = i * blockSize
    const end = Math.min(data.length, start + blockSize)
    let maxVal = 0
    for (let j = start; j < end; j++) {
      const v = Math.abs(data[j])
      if (v > maxVal) maxVal = v
    }
    peaks[i] = maxVal
  }
  return peaks
}

function extractPeaksFromAudioBuffer(buffer: AudioBuffer, bucketCount: number): Float32Array {
  const ch0 = buffer.getChannelData(0)
  if (buffer.numberOfChannels === 1) {
    return extractPeaksFromChannel(ch0, bucketCount)
  }
  const ch1 = buffer.getChannelData(1)
  const peaks = new Float32Array(bucketCount)
  const blockSize = Math.max(1, Math.floor(buffer.length / bucketCount))
  for (let i = 0; i < bucketCount; i++) {
    const start = i * blockSize
    const end = Math.min(buffer.length, start + blockSize)
    let maxVal = 0
    for (let j = start; j < end; j++) {
      const v = Math.max(Math.abs(ch0[j]), Math.abs(ch1[j]))
      if (v > maxVal) maxVal = v
    }
    peaks[i] = maxVal
  }
  return peaks
}

function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12)
}

function encodeStereoWav16(left: Float32Array, right: Float32Array, sampleRate: number): Blob {
  const numFrames = left.length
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

function synthesizeDemoBackingTrack(): {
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
          (Math.sin(w) + 0.3 * Math.sin(2 * w) * Math.exp(-t * 3.0) + 0.1 * Math.sin(3 * w) * Math.exp(-t * 5.0)) *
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

/* ============================================================================
   LOCALIZED COPY & SAMPLE SONGS
   ============================================================================ */

const SAMPLE_SONGS: Record<LocaleId, SamplePreset[]> = {
  en: [
    {
      id: 'synthwave',
      label: 'Midnight Tape (Synced)',
      badge: '100 BPM · Synced',
      meta: {
        title: 'Midnight Cassette Loop',
        artist: 'PaneTool Studio',
        album: 'Hall V Sessions',
        offsetMs: 0,
      },
      lines: [
        { timeMs: 0, text: '(Warm synth intro — 1 bar)' },
        { timeMs: 2400, text: 'City lights flicker on the midnight glass' },
        { timeMs: 4800, text: 'Tracing quiet echoes as the night trains pass' },
        { timeMs: 7200, text: 'Hold the tape steady while the chords unwind' },
        { timeMs: 9600, text: 'Every little timestamp leaves the noise behind' },
        { timeMs: 12000, text: 'Tap on the downbeat, catch the glowing line' },
        { timeMs: 14400, text: 'Syncing every syllable in golden time' },
        { timeMs: 16800, text: 'Soft electric piano fading in the rain' },
        { timeMs: 19200, text: 'Spin it back to zero, play the loop again' },
        { timeMs: 21600, text: '(Outro fade — Cmaj7)' },
      ],
    },
    {
      id: 'lantern',
      label: 'Paper Lantern (Tap Practice)',
      badge: 'Unsynced · Practice',
      meta: {
        title: 'Paper Lantern Rain',
        artist: 'Night Desk Quartet',
        album: 'Local Audio Demos',
        offsetMs: 0,
      },
      lines: [
        { timeMs: null, text: 'Raindrops drumming on the cedar eaves' },
        { timeMs: null, text: 'Amber lanterns swaying in the evening breeze' },
        { timeMs: null, text: 'Ink upon the margin, melody in mind' },
        { timeMs: null, text: 'Counting every measure we can leave behind' },
        { timeMs: null, text: 'Step into the chorus as the bass drops low' },
        { timeMs: null, text: 'Watch the quiet skyline catch a warmer glow' },
        { timeMs: null, text: 'Keep the rhythm breathing till the final bar' },
        { timeMs: null, text: 'Every synced horizon feels just where we are' },
      ],
    },
    {
      id: 'espresso',
      label: 'Espresso & Code (Synced)',
      badge: 'Upbeat · Synced',
      meta: {
        title: 'Espresso & Clean Commits',
        artist: 'Zero-Upload Trio',
        album: 'Browser Local Vol. 1',
        offsetMs: 0,
      },
      lines: [
        { timeMs: 2400, text: 'Double shot steaming on a Tuesday dawn' },
        { timeMs: 4800, text: 'Cursor blinking steady while the builds run on' },
        { timeMs: 7200, text: 'No cloud server waiting, everything stays here' },
        { timeMs: 9600, text: 'Waveform painted crisp and every vocal clear' },
        { timeMs: 12000, text: 'Nudge fifty milliseconds, lock it to the snare' },
        { timeMs: 14400, text: 'Karaoke spotlight shining everywhere' },
        { timeMs: 16800, text: 'Export LRC, WebVTT, and clean SRT' },
        { timeMs: 19200, text: 'Ship it to the player in perfect harmony' },
      ],
    },
  ],
  'zh-CN': [
    {
      id: 'synthwave',
      label: '午夜磁带（已打轴）',
      badge: '100 BPM · 已同步',
      meta: {
        title: '午夜磁带回响',
        artist: 'PaneTool 声音工坊',
        album: 'V 馆录音室',
        offsetMs: 0,
      },
      lines: [
        { timeMs: 0, text: '（电钢前奏 — 1 小节）' },
        { timeMs: 2400, text: '城市霓虹落在午夜的玻璃窗' },
        { timeMs: 4800, text: '末班列车穿过安静的旧街巷' },
        { timeMs: 7200, text: '按住磁带节拍让和弦慢慢淌' },
        { timeMs: 9600, text: '每一格时间戳把喧嚣轻轻藏' },
        { timeMs: 12000, text: '跟着重拍敲下此刻高亮的诗行' },
        { timeMs: 14400, text: '每个音节都与鼓点严丝合缝相撞' },
        { timeMs: 16800, text: '温柔电钢声在雨夜缓缓收场' },
        { timeMs: 19200, text: '倒带回到零点再把副歌轻唱' },
        { timeMs: 21600, text: '（尾奏渐弱 — Cmaj7）' },
      ],
    },
    {
      id: 'lantern',
      label: '纸灯细雨（待打轴练习）',
      badge: '未同步 · 练习稿',
      meta: {
        title: '纸灯细雨夜',
        artist: '书桌四重奏',
        album: '本地打轴练习集',
        offsetMs: 0,
      },
      lines: [
        { timeMs: null, text: '细雨轻轻敲打檐下的木栏' },
        { timeMs: null, text: '纸灯摇曳照亮微凉的傍晚' },
        { timeMs: null, text: '随手记下几句未完的旋律' },
        { timeMs: null, text: '一拍一拍校准流逝的思绪' },
        { timeMs: null, text: '低音落下时刻正好进副歌' },
        { timeMs: null, text: '窗外整片夜色染上了暖色' },
        { timeMs: null, text: '守住这段呼吸直到尾奏响' },
        { timeMs: null, text: '字字合拍便是此刻的微光' },
      ],
    },
    {
      id: 'espresso',
      label: '浓缩咖啡与代码（已打轴）',
      badge: '轻快 · 已同步',
      meta: {
        title: '浓缩咖啡与洁净提交',
        artist: '零上传三重奏',
        album: '纯本地专辑 Vol.1',
        offsetMs: 0,
      },
      lines: [
        { timeMs: 2400, text: '周二清晨刚萃好的双份浓缩香' },
        { timeMs: 4800, text: '光标稳稳闪烁在终端屏幕中央' },
        { timeMs: 7200, text: '无需上传云端一切留在本机舱' },
        { timeMs: 9600, text: '波形清晰铺开人声鼓点全在场' },
        { timeMs: 12000, text: '微调五十毫秒刚好踩在军鼓上' },
        { timeMs: 14400, text: '卡拉OK舞台瞬间点亮这一行' },
        { timeMs: 16800, text: '一键导出 LRC、SRT 与 VTT 档' },
        { timeMs: 19200, text: '放进播放器里句句精准不走样' },
      ],
    },
  ],
  ja: [
    {
      id: 'synthwave',
      label: 'ミッドナイト・テープ（同期済）',
      badge: '100 BPM · 同期済',
      meta: {
        title: 'ミッドナイト・カセット',
        artist: 'PaneTool スタジオ',
        album: 'Hall V セッション',
        offsetMs: 0,
      },
      lines: [
        { timeMs: 0, text: '（エレクトリックピアノ・イントロ）' },
        { timeMs: 2400, text: '真夜中の窓辺にネオンが揺れてる' },
        { timeMs: 4800, text: '終電の余韻が静かに消えてく' },
        { timeMs: 7200, text: 'テープの回転にコードを預けて' },
        { timeMs: 9600, text: 'タイムスタンプ一つで雑音を忘れて' },
        { timeMs: 12000, text: '頭拍に合わせて光る行を刻もう' },
        { timeMs: 14400, text: 'すべての言葉がリズムに溶け合う' },
        { timeMs: 16800, text: '雨音に溶けるピアノのやさしい響き' },
        { timeMs: 19200, text: 'ゼロに巻き戻して何度でも再生しよう' },
        { timeMs: 21600, text: '（アウトロ・フェード — Cmaj7）' },
      ],
    },
    {
      id: 'lantern',
      label: '紙提灯の雨（タップ練習用）',
      badge: '未同期 · 練習用',
      meta: {
        title: '紙提灯と夜の雨',
        artist: 'ナイトデスク四重奏',
        album: 'ローカル同期練習集',
        offsetMs: 0,
      },
      lines: [
        { timeMs: null, text: '軒先をたたく細かな雨の粒' },
        { timeMs: null, text: '淡い提灯が夜風に揺れている' },
        { timeMs: null, text: 'ノートの余白に書き留めたメロディ' },
        { timeMs: null, text: '小節を数えて時間を整える' },
        { timeMs: null, text: 'ベースが響く瞬間にサビへ入る' },
        { timeMs: null, text: '遠くの街並みが温かく灯る' },
        { timeMs: null, text: '最後の小節まで呼吸を合わせて' },
        { timeMs: null, text: 'ぴたりと揃う歌詞が胸に届く' },
      ],
    },
    {
      id: 'espresso',
      label: 'エスプレッソとコード（同期済）',
      badge: '軽快 · 同期済',
      meta: {
        title: 'エスプレッソとクリーンコミット',
        artist: 'ゼロアップロード三重奏',
        album: 'ブラウザローカル Vol.1',
        offsetMs: 0,
      },
      lines: [
        { timeMs: 2400, text: '火曜の朝に淹れたダブルエスプレッソ' },
        { timeMs: 4800, text: 'ビルドが通るあいだカーソルが点滅' },
        { timeMs: 7200, text: 'クラウド送信ゼロですべて手元で完結' },
        { timeMs: 9600, text: '波形もマーカーもくっきり見渡せる' },
        { timeMs: 12000, text: '50ミリ秒ずらしてスネアにジャストイン' },
        { timeMs: 14400, text: 'カラオケステージがリアルタイムに光る' },
        { timeMs: 16800, text: 'LRC も SRT も WebVTT も即書き出し' },
        { timeMs: 19200, text: '完璧なタイミングでプレイヤーへ届けよう' },
      ],
    },
  ],
}

interface CopyBundle {
  audioEyebrow: string
  audioTitle: string
  uploadAudio: string
  generateDemo: string
  generatingDemo: string
  demoTrackName: string
  dropHint: string
  supportedFormats: string
  play: string
  pause: string
  rewind3s: string
  forward3s: string
  speedLabel: string
  loopLabel: string
  volumeLabel: string
  waveformHint: string
  noAudioBanner: string
  decodeError: string
  importSuccess: (count: number, fmt: string) => string
  demoReady: string
  statTotalLines: string
  statSynced: string
  statDuration: string
  statSpanOffset: string
  statNoAudio: string
  statSyncedPct: (pct: number) => string
  statAvgSpan: (sec: string) => string
  statOffsetSub: (ms: number) => string
  karaokeEyebrow: string
  karaokeTitle: string
  karaokeHint: string
  karaokeWaiting: string
  karaokeNoSynced: string
  karaokeClickSeek: string
  karaokeLineCounter: (curr: number, total: number) => string
  editorEyebrow: string
  editorTitle: string
  tabTimeline: string
  tabRaw: string
  importFile: string
  sampleLabel: string
  tapBarTitle: string
  stampBtn: string
  stepBackBtn: string
  shortcutsToggle: string
  shortcutsHint: string
  activeLineLabel: (idx: number, total: number) => string
  allLinesDone: string
  restartCursor: string
  batchShiftLabel: string
  applyShift: string
  sortByTime: string
  removeEmpty: string
  stripTimestamps: string
  addLine: string
  rawLyricsLabel: string
  rawLyricsHint: string
  rawPlaceholder: string
  applyRawReplace: string
  applyRawPreserve: string
  stripTagsInRaw: string
  removeEmptyInRaw: string
  colIndex: string
  colTime: string
  colLyric: string
  colActions: string
  seekToLineTitle: string
  nudgeTitle: (ms: number) => string
  insertBelowTitle: string
  duplicateTitle: string
  clearTimeTitle: string
  deleteLineTitle: string
  lyricPlaceholder: string
  metaEyebrow: string
  metaTitle: string
  metaSongTitle: string
  metaArtist: string
  metaAlbum: string
  metaOffset: string
  metaOffsetHint: string
  exportEyebrow: string
  exportTitle: string
  downloadBtn: (ext: string) => string
  exportEmptyHint: string
  formatLabels: Record<ExportFormat, string>
}

const COPY: Record<LocaleId, CopyBundle> = {
  en: {
    audioEyebrow: 'Audio Deck & Waveform',
    audioTitle: 'Track Transport & Interactive Waveform',
    uploadAudio: 'Upload Audio',
    generateDemo: 'Generate Demo Track (~24s)',
    generatingDemo: 'Synthesizing...',
    demoTrackName: 'Demo Backing Track · 100 BPM (Synth WAV)',
    dropHint: 'Drop MP3, WAV, M4A, OGG, FLAC, or WebM here — 100% browser-local decoding',
    supportedFormats: 'MP3 · WAV · M4A · OGG · FLAC · WebM',
    play: 'Play',
    pause: 'Pause',
    rewind3s: '-3s',
    forward3s: '+3s',
    speedLabel: 'Speed',
    loopLabel: 'Loop',
    volumeLabel: 'Volume',
    waveformHint: 'Click or drag anywhere on the waveform to scrub · Vertical ticks mark synced lyric cues',
    noAudioBanner: 'Load a local audio file or generate the built-in 24s 100 BPM synth backing track to start tap-syncing.',
    decodeError: 'Could not decode waveform peaks for this audio format, but playback is still available.',
    importSuccess: (count, fmt) => `Imported ${count} lines from ${fmt.toUpperCase()}.`,
    demoReady: 'Generated 24.0s 100 BPM stereo WAV demo track locally.',
    statTotalLines: 'Total Lines',
    statSynced: 'Synced Progress',
    statDuration: 'Audio Duration',
    statSpanOffset: 'Avg Interval / Offset',
    statNoAudio: 'No track',
    statSyncedPct: (pct) => `${pct}% timestamped`,
    statAvgSpan: (sec) => `${sec}s avg cue span`,
    statOffsetSub: (ms) => `Header offset ${ms >= 0 ? `+${ms}` : ms} ms`,
    karaokeEyebrow: 'Real-Time Stage',
    karaokeTitle: 'Live Karaoke Preview',
    karaokeHint: 'Click any synced line to jump playback directly to that cue',
    karaokeWaiting: '♪ Instrumental / Waiting for next cue...',
    karaokeNoSynced: 'Stamp at least one lyric line to preview live Karaoke highlighting.',
    karaokeClickSeek: 'Click line to seek',
    karaokeLineCounter: (curr, total) => `Cue ${curr} / ${total}`,
    editorEyebrow: 'Tap-to-Sync Studio',
    editorTitle: 'Lyrics Timeline & Batch Tools',
    tabTimeline: 'Sync Timeline',
    tabRaw: 'Raw Lyrics & Import',
    importFile: 'Import .lrc / .srt / .vtt',
    sampleLabel: 'Sample Songs',
    tapBarTitle: 'Live Tap-Sync Control',
    stampBtn: 'Stamp Current Line',
    stepBackBtn: 'Step Back',
    shortcutsToggle: 'Tap-Sync Keys (Space / Enter / Backspace)',
    shortcutsHint: 'Shortcuts automatically pause while typing in inputs.',
    activeLineLabel: (idx, total) => `Active Pointer · Line ${idx} of ${total}`,
    allLinesDone: 'End of lyrics reached — click any row or restart pointer to re-sync.',
    restartCursor: 'Restart Pointer',
    batchShiftLabel: 'Batch Offset (ms)',
    applyShift: 'Shift All',
    sortByTime: 'Sort by Time',
    removeEmpty: 'Remove Empty',
    stripTimestamps: 'Clear All Times',
    addLine: 'Add Line',
    rawLyricsLabel: 'Paste Raw Lyrics or LRC / SRT / VTT Content',
    rawLyricsHint: 'Supports plain text, [mm:ss.xx] LRC tags, SRT, and WebVTT cues',
    rawPlaceholder: 'Paste song lyrics here (one line per cue) or paste an existing .lrc / .srt / .vtt file...',
    applyRawReplace: 'Parse & Replace Timeline',
    applyRawPreserve: 'Update Text (Keep Timestamps)',
    stripTagsInRaw: 'Strip [mm:ss.xx] Tags',
    removeEmptyInRaw: 'Remove Empty Lines',
    colIndex: '#',
    colTime: 'Timestamp [mm:ss.xx]',
    colLyric: 'Lyric Line',
    colActions: 'Nudge & Edit',
    seekToLineTitle: 'Jump audio to this timestamp',
    nudgeTitle: (ms) => `Nudge timestamp by ${ms > 0 ? `+${ms}` : ms} ms`,
    insertBelowTitle: 'Insert empty line below',
    duplicateTitle: 'Duplicate line',
    clearTimeTitle: 'Clear timestamp',
    deleteLineTitle: 'Delete line',
    lyricPlaceholder: 'Type lyric text or leave blank for instrumental break...',
    metaEyebrow: 'ID3 Header Tags',
    metaTitle: 'LRC Metadata & Global Offset',
    metaSongTitle: 'Title [ti:]',
    metaArtist: 'Artist [ar:]',
    metaAlbum: 'Album [al:]',
    metaOffset: 'Header Offset [offset:] (ms)',
    metaOffsetHint: '+ shifts display earlier, - delays',
    exportEyebrow: 'Multi-Format Output',
    exportTitle: 'Live Export (.lrc · .srt · .vtt · .txt)',
    downloadBtn: (ext) => `Download .${ext}`,
    exportEmptyHint: 'Stamp lyric lines or add text to generate export output.',
    formatLabels: {
      lrc: 'LRC (.lrc)',
      srt: 'SubRip (.srt)',
      vtt: 'WebVTT (.vtt)',
      txt: 'Plain Text (.txt)',
    },
  },
  'zh-CN': {
    audioEyebrow: '音频播放与波形',
    audioTitle: '播放控制与交互式波形轨道',
    uploadAudio: '上传本地音频',
    generateDemo: '生成演示伴奏 (~24秒)',
    generatingDemo: '正在合成伴奏...',
    demoTrackName: '内置合成伴奏 · 100 BPM (立体声 WAV)',
    dropHint: '拖拽 MP3、WAV、M4A、OGG、FLAC 或 WebM 至此 — 100% 浏览器本地解码',
    supportedFormats: 'MP3 · WAV · M4A · OGG · FLAC · WebM',
    play: '播放',
    pause: '暂停',
    rewind3s: '后退 3s',
    forward3s: '快进 3s',
    speedLabel: '倍速',
    loopLabel: '单曲循环',
    volumeLabel: '音量',
    waveformHint: '点击或拖动波形任意位置即可精准定位 · 竖线标记已同步歌词的时间点',
    noAudioBanner: '上传本地音乐文件，或一键生成内置 24 秒 100 BPM 和弦伴奏，立即体验敲击打轴。',
    decodeError: '当前音频格式无法提取波形峰值，但仍可正常播放与打轴。',
    importSuccess: (count, fmt) => `已从 ${fmt.toUpperCase()} 成功导入 ${count} 行歌词。`,
    demoReady: '已在本地生成 24.0 秒 100 BPM 立体声 WAV 演示伴奏。',
    statTotalLines: '歌词总行数',
    statSynced: '打轴进度',
    statDuration: '音频时长',
    statSpanOffset: '平均句距 / 偏移',
    statNoAudio: '未加载音频',
    statSyncedPct: (pct) => `已打轴 ${pct}%`,
    statAvgSpan: (sec) => `平均每句 ${sec} 秒`,
    statOffsetSub: (ms) => `标签偏移 ${ms >= 0 ? `+${ms}` : ms} ms`,
    karaokeEyebrow: '实时舞台预览',
    karaokeTitle: '卡拉OK 歌词同步舞台',
    karaokeHint: '点击任意已打轴歌词行即可瞬间跳转播放进度',
    karaokeWaiting: '♪ 间奏中 / 等待下一句歌词...',
    karaokeNoSynced: '至少为一行歌词打上时间戳后，即可在此实时预览卡拉OK高亮效果。',
    karaokeClickSeek: '点击跳转',
    karaokeLineCounter: (curr, total) => `第 ${curr} / ${total} 句`,
    editorEyebrow: '敲击打轴工作台',
    editorTitle: '歌词时间轴与批量微调',
    tabTimeline: '时间轴打轴',
    tabRaw: '纯文本与导入',
    importFile: '导入 .lrc / .srt / .vtt',
    sampleLabel: '示例歌曲',
    tapBarTitle: '实时打轴指针',
    stampBtn: '打标当前行',
    stepBackBtn: '回退上一行',
    shortcutsToggle: '快捷键打轴 (Space / Enter / Backspace)',
    shortcutsHint: '在输入框内打字时自动暂停快捷键，互不干扰。',
    activeLineLabel: (idx, total) => `当前指针 · 第 ${idx} / ${total} 行`,
    allLinesDone: '已打轴至最后一行 — 点击任意行号或重置指针即可重新打轴。',
    restartCursor: '指针归零',
    batchShiftLabel: '全局平移 (ms)',
    applyShift: '应用平移',
    sortByTime: '按时间排序',
    removeEmpty: '清除空行',
    stripTimestamps: '清空全部时间',
    addLine: '新增一行',
    rawLyricsLabel: '粘贴纯文本歌词或 .lrc / .srt / .vtt 内容',
    rawLyricsHint: '自动识别纯文本、[mm:ss.xx] LRC 标签、SubRip SRT 与 WebVTT 字幕',
    rawPlaceholder: '在此粘贴歌词（每行一句），或直接粘贴已有 .lrc / .srt / .vtt 内容...',
    applyRawReplace: '解析并替换时间轴',
    applyRawPreserve: '仅更新歌词（保留时间戳）',
    stripTagsInRaw: '去除时间标签',
    removeEmptyInRaw: '去除空行',
    colIndex: '#',
    colTime: '时间戳 [mm:ss.xx]',
    colLyric: '歌词文本',
    colActions: '微调与操作',
    seekToLineTitle: '跳转到此行时间播放',
    nudgeTitle: (ms) => `时间戳微调 ${ms > 0 ? `+${ms}` : ms} ms`,
    insertBelowTitle: '在下方插入空行',
    duplicateTitle: '复制此行',
    clearTimeTitle: '清除此行时间戳',
    deleteLineTitle: '删除此行',
    lyricPlaceholder: '输入歌词内容，留空可作间奏停顿行...',
    metaEyebrow: 'ID3 头部标签',
    metaTitle: 'LRC 歌曲元信息与全局偏移',
    metaSongTitle: '曲名 [ti:]',
    metaArtist: '歌手 [ar:]',
    metaAlbum: '专辑 [al:]',
    metaOffset: '头部偏移 [offset:] (ms)',
    metaOffsetHint: '正值提前显示，负值延迟显示',
    exportEyebrow: '多格式实时导出',
    exportTitle: '实时输出 (.lrc · .srt · .vtt · .txt)',
    downloadBtn: (ext) => `下载 .${ext}`,
    exportEmptyHint: '输入歌词或打上时间戳后将在此生成对应格式。',
    formatLabels: {
      lrc: 'LRC (.lrc)',
      srt: 'SRT 字幕 (.srt)',
      vtt: 'WebVTT (.vtt)',
      txt: '纯文本 (.txt)',
    },
  },
  ja: {
    audioEyebrow: 'オーディオデッキ＆波形',
    audioTitle: 'トランスポート＆インタラクティブ波形',
    uploadAudio: '音声を読み込む',
    generateDemo: 'デモ伴奏を生成 (~24秒)',
    generatingDemo: '伴奏を合成中...',
    demoTrackName: '内蔵シンセ伴奏 · 100 BPM (ステレオ WAV)',
    dropHint: 'MP3・WAV・M4A・OGG・FLAC・WebM をドロップ — 100% ブラウザ内デコード',
    supportedFormats: 'MP3 · WAV · M4A · OGG · FLAC · WebM',
    play: '再生',
    pause: '一時停止',
    rewind3s: '-3秒',
    forward3s: '+3秒',
    speedLabel: '再生速度',
    loopLabel: 'ループ',
    volumeLabel: '音量',
    waveformHint: '波形をクリックまたはドラッグしてシーク · 縦線は同期済み歌詞マーカーを表示',
    noAudioBanner: 'ローカル音声を読み込むか、内蔵の24秒 100 BPM シンセ伴奏を生成してタップ同期を始めましょう。',
    decodeError: 'この形式の波形ピーク抽出に失敗しましたが、音声再生と同期編集はそのまま利用できます。',
    importSuccess: (count, fmt) => `${fmt.toUpperCase()} から ${count} 行を読み込みました。`,
    demoReady: '24.0秒・100 BPM のステレオ WAV デモ伴奏をローカル生成しました。',
    statTotalLines: '総行数',
    statSynced: '同期進捗',
    statDuration: '再生時間',
    statSpanOffset: '平均間隔 / オフセット',
    statNoAudio: '未読込',
    statSyncedPct: (pct) => `${pct}% タイムスタンプ済`,
    statAvgSpan: (sec) => `平均 ${sec}秒 / 行`,
    statOffsetSub: (ms) => `ヘッダー補正 ${ms >= 0 ? `+${ms}` : ms} ms`,
    karaokeEyebrow: 'リアルタイムステージ',
    karaokeTitle: 'ライブ・カラオケプレビュー',
    karaokeHint: '同期済みの行をクリックするとその位置へ即座にシークします',
    karaokeWaiting: '♪ 間奏 / 次のフレーズを待機中...',
    karaokeNoSynced: '1行以上にタイムスタンプを打つとカラオケハイライトが表示されます。',
    karaokeClickSeek: 'クリックでシーク',
    karaokeLineCounter: (curr, total) => `${curr} / ${total} 行目`,
    editorEyebrow: 'タップ同期スタジオ',
    editorTitle: '歌詞タイムライン＆一括調整',
    tabTimeline: 'タイムライン同期',
    tabRaw: 'テキスト編集・読込',
    importFile: '.lrc / .srt / .vtt 読込',
    sampleLabel: 'サンプル曲',
    tapBarTitle: 'ライブ・タップ同期',
    stampBtn: '現在行をスタンプ',
    stepBackBtn: '前の行へ戻る',
    shortcutsToggle: 'ショートカット同期 (Space / Enter / Backspace)',
    shortcutsHint: '入力欄にフォーカス中はショートカットが自動停止します。',
    activeLineLabel: (idx, total) => `アクティブ行 · ${idx} / ${total}`,
    allLinesDone: '最終行まで完了しました — 行をクリックするかポインタを先頭に戻してください。',
    restartCursor: '先頭へ戻す',
    batchShiftLabel: '一括シフト (ms)',
    applyShift: '一括適用',
    sortByTime: '時間順に並替',
    removeEmpty: '空行を削除',
    stripTimestamps: '全タイムクリア',
    addLine: '行を追加',
    rawLyricsLabel: '歌詞テキストまたは LRC / SRT / VTT を貼り付け',
    rawLyricsHint: 'プレーンテキスト、[mm:ss.xx] LRC タグ、SRT、WebVTT に対応',
    rawPlaceholder: '1行1フレーズで歌詞を貼り付けるか、既存の .lrc / .srt / .vtt を貼り付けてください...',
    applyRawReplace: '解析してタイムラインに反映',
    applyRawPreserve: '歌詞のみ更新（時刻を維持）',
    stripTagsInRaw: '時間タグを除去',
    removeEmptyInRaw: '空行を削除',
    colIndex: '#',
    colTime: 'タイムスタンプ [mm:ss.xx]',
    colLyric: '歌詞テキスト',
    colActions: '微調整・編集',
    seekToLineTitle: 'このタイムスタンプへシーク',
    nudgeTitle: (ms) => `タイムスタンプを ${ms > 0 ? `+${ms}` : ms} ms 調整`,
    insertBelowTitle: '下に空行を挿入',
    duplicateTitle: '行を複製',
    clearTimeTitle: 'タイムスタンプを消去',
    deleteLineTitle: '行を削除',
    lyricPlaceholder: '歌詞を入力（空欄で間奏行になります）...',
    metaEyebrow: 'ID3 ヘッダータグ',
    metaTitle: 'LRC メタデータ＆オフセット',
    metaSongTitle: '曲名 [ti:]',
    metaArtist: 'アーティスト [ar:]',
    metaAlbum: 'アルバム [al:]',
    metaOffset: 'ヘッダーオフセット [offset:] (ms)',
    metaOffsetHint: '正の値で早く表示、負の値で遅く表示',
    exportEyebrow: 'マルチフォーマット書き出し',
    exportTitle: 'ライブ出力 (.lrc · .srt · .vtt · .txt)',
    downloadBtn: (ext) => `.${ext} をダウンロード`,
    exportEmptyHint: '歌詞を入力またはタイムスタンプを打つと出力が生成されます。',
    formatLabels: {
      lrc: 'LRC (.lrc)',
      srt: 'SubRip (.srt)',
      vtt: 'WebVTT (.vtt)',
      txt: 'テキスト (.txt)',
    },
  },
}

/* ============================================================================
   SUB-COMPONENT: INLINE TIMESTAMP INPUT
   ============================================================================ */

function TimestampInput({
  valueMs,
  onCommit,
  ariaLabel,
}: {
  valueMs: number | null
  onCommit: (nextMs: number | null) => void
  ariaLabel: string
}) {
  const formatted = valueMs !== null ? formatLrcTimestamp(valueMs) : ''
  const [draft, setDraft] = useState(formatted)
  const [focused, setFocused] = useState(false)
  const skipBlurCommitRef = useRef(false)

  useEffect(() => {
    if (!focused) {
      setDraft(formatted)
    }
  }, [formatted, focused])

  const commit = () => {
    const trimmed = draft.trim()
    if (!trimmed) {
      onCommit(null)
      return
    }
    const parsed = parseTimestampInput(trimmed)
    if (parsed !== null) {
      onCommit(parsed)
      setDraft(formatLrcTimestamp(parsed))
    } else {
      setDraft(formatted)
    }
  }

  return (
    <input
      type="text"
      value={focused ? draft : formatted}
      onFocus={() => {
        skipBlurCommitRef.current = false
        setFocused(true)
        setDraft(formatted)
      }}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        setFocused(false)
        if (skipBlurCommitRef.current) {
          skipBlurCommitRef.current = false
          return
        }
        commit()
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault()
          skipBlurCommitRef.current = true
          commit()
          e.currentTarget.blur()
        } else if (e.key === 'Escape') {
          e.preventDefault()
          skipBlurCommitRef.current = true
          setDraft(formatted)
          e.currentTarget.blur()
        }
      }}
      placeholder="--:--.--"
      aria-label={ariaLabel}
      className={cn(
        'pt-input pt-mono w-[90px] px-2 py-1 text-center text-xs tabular-nums',
        valueMs !== null ? 'font-semibold text-[var(--pt-ink)]' : 'text-[var(--pt-ink-muted)]',
      )}
    />
  )
}

/* ============================================================================
   MAIN COMPONENT
   ============================================================================ */

const PLAYBACK_RATES = [0.5, 0.75, 1, 1.25, 1.5] as const

function buildInitialLines(preset: SamplePreset): LyricLine[] {
  return preset.lines.map((item, idx) => ({
    id: `init-${preset.id}-${idx + 1}`,
    timeMs: item.timeMs,
    text: item.text,
  }))
}

function downloadTextFile(content: string, filename: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1600)
}

function slugifyFilename(title: string): string {
  const clean = title
    .trim()
    .replace(/[\\/:*?"<>|]+/g, '')
    .replace(/\s+/g, '-')
    .slice(0, 48)
  return clean || 'lyrics-synced'
}

export function LrcLyricsSyncEditorTool() {
  const copy = useLocalizedCopy(COPY)
  const samplePresets = useLocalizedCopy(SAMPLE_SONGS)

  // Deterministic ID generator (never uses Math.random during render)
  const idCounterRef = useRef(100)
  const nextId = useCallback(() => {
    idCounterRef.current += 1
    return `line-${idCounterRef.current}`
  }, [])

  // Lyrics & Metadata State (starts with deterministic EN preset for SSR hydration safety)
  const [lines, setLines] = useState<LyricLine[]>(() => buildInitialLines(SAMPLE_SONGS.en[0]))
  const [meta, setMeta] = useState<LrcMetadata>(() => ({ ...SAMPLE_SONGS.en[0].meta }))
  const [activePointer, setActivePointer] = useState<number>(0)
  const [editorTab, setEditorTab] = useState<EditorTab>('timeline')
  const [rawDraft, setRawDraft] = useState<string>(() =>
    serializeLrc(buildInitialLines(SAMPLE_SONGS.en[0]), SAMPLE_SONGS.en[0].meta),
  )
  const [exportFormat, setExportFormat] = useState<ExportFormat>('lrc')
  const [batchShiftInput, setBatchShiftInput] = useState<string>('0')
  const [tapShortcutsEnabled, setTapShortcutsEnabled] = useState<boolean>(true)
  const [statusNotice, setStatusNotice] = useState<string | null>(null)
  const [statusTone, setStatusTone] = useState<'neutral' | 'success' | 'danger'>('neutral')

  // Audio Transport State
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const [track, setTrack] = useState<AudioTrackInfo | null>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTimeSec, setCurrentTimeSec] = useState(0)
  const [durationSec, setDurationSec] = useState(0)
  const [playbackRate, setPlaybackRate] = useState<number>(1)
  const [loopEnabled, setLoopEnabled] = useState<boolean>(false)
  const [volume, setVolume] = useState<number>(0.85)
  const [muted, setMuted] = useState<boolean>(false)
  const [isDraggingAudio, setIsDraggingAudio] = useState<boolean>(false)
  const [isGeneratingDemo, setIsGeneratingDemo] = useState<boolean>(false)

  // Canvas & Stage Refs
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const waveformWrapRef = useRef<HTMLDivElement | null>(null)
  const [waveformWidth, setWaveformWidth] = useState<number>(720)
  const [hoverSec, setHoverSec] = useState<number | null>(null)
  const isScrubbingRef = useRef<boolean>(false)
  const [themeTick, setThemeTick] = useState<number>(0)

  const karaokeBoxRef = useRef<HTMLDivElement | null>(null)
  const karaokeItemRefs = useRef<Map<string, HTMLButtonElement>>(new Map())

  const audioFileInputRef = useRef<HTMLInputElement | null>(null)
  const lyricsFileInputRef = useRef<HTMLInputElement | null>(null)

  const showNotice = useCallback(
    (msg: string, tone: 'neutral' | 'success' | 'danger' = 'neutral') => {
      setStatusNotice(msg)
      setStatusTone(tone)
    },
    [],
  )

  // Cleanup object URL on unmount or replacement
  const trackUrlRef = useRef<string | null>(null)
  useEffect(() => {
    trackUrlRef.current = track?.url ?? null
  }, [track])

  useEffect(() => {
    return () => {
      if (trackUrlRef.current) {
        URL.revokeObjectURL(trackUrlRef.current)
      }
    }
  }, [])

  // Observe theme/color-mode changes for canvas redraw
  useEffect(() => {
    if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return
    const observer = new MutationObserver(() => {
      setThemeTick((t) => t + 1)
    })
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme', 'data-color-mode'],
    })
    return () => observer.disconnect()
  }, [])

  // Observe waveform container resize
  useEffect(() => {
    const el = waveformWrapRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect
      if (rect && rect.width > 120) {
        setWaveformWidth(Math.floor(rect.width))
      }
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // Sync audio element properties
  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    audio.playbackRate = playbackRate
  }, [playbackRate, track?.url])

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    audio.loop = loopEnabled
  }, [loopEnabled])

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    audio.volume = muted ? 0 : volume
  }, [volume, muted])

  // Smooth RAF loop for high-frequency playhead & karaoke progress
  useEffect(() => {
    if (!isPlaying) return
    let rafId = 0
    const tick = () => {
      const audio = audioRef.current
      if (audio) {
        setCurrentTimeSec(audio.currentTime)
      }
      rafId = window.requestAnimationFrame(tick)
    }
    rafId = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(rafId)
  }, [isPlaying])

  /* --------------------------------------------------------------------------
     AUDIO LOADING & DEMO SYNTHESIS
     -------------------------------------------------------------------------- */

  const loadAudioFile = useCallback(
    async (file: File) => {
      const prevUrl = trackUrlRef.current
      const nextUrl = URL.createObjectURL(file)
      if (prevUrl) {
        URL.revokeObjectURL(prevUrl)
      }

      setIsPlaying(false)
      setCurrentTimeSec(0)

      let peaks: Float32Array = new Float32Array(WAVEFORM_BUCKETS)
      let decodedDuration = 0
      let sampleRate = 44100
      let channels = 2

      try {
        const arrayBuf = await file.arrayBuffer()
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
        if (AudioCtx) {
          const ctx = new AudioCtx()
          try {
            const audioBuf = await ctx.decodeAudioData(arrayBuf.slice(0))
            decodedDuration = audioBuf.duration
            sampleRate = audioBuf.sampleRate
            channels = audioBuf.numberOfChannels
            peaks = extractPeaksFromAudioBuffer(audioBuf, WAVEFORM_BUCKETS)
          } finally {
            void ctx.close()
          }
        }
        showNotice(`${file.name}`, 'success')
      } catch {
        // Fallback: synthetic flat placeholder peaks while native <audio> plays
        peaks.fill(0.18)
        showNotice(copy.decodeError, 'danger')
      }

      setDurationSec(decodedDuration)
      setTrack({
        name: file.name,
        url: nextUrl,
        durationSec: decodedDuration,
        sampleRate,
        channels,
        isDemo: false,
        peaks,
      })
    },
    [copy.decodeError, showNotice],
  )

  const handleGenerateDemoTrack = useCallback(() => {
    setIsGeneratingDemo(true)
    window.setTimeout(() => {
      try {
        const { blob, durationSec: dur, sampleRate, peaks } = synthesizeDemoBackingTrack()
        const prevUrl = trackUrlRef.current
        const nextUrl = URL.createObjectURL(blob)
        if (prevUrl) {
          URL.revokeObjectURL(prevUrl)
        }
        setIsPlaying(false)
        setCurrentTimeSec(0)
        setDurationSec(dur)
        setTrack({
          name: copy.demoTrackName,
          url: nextUrl,
          durationSec: dur,
          sampleRate,
          channels: 2,
          isDemo: true,
          peaks,
        })
        showNotice(copy.demoReady, 'success')
      } finally {
        setIsGeneratingDemo(false)
      }
    }, 16)
  }, [copy.demoReady, copy.demoTrackName, showNotice])

  /* --------------------------------------------------------------------------
     TRANSPORT CONTROLS
     -------------------------------------------------------------------------- */

  const effectiveDuration = useMemo(() => {
    if (durationSec > 0) return durationSec
    if (track && track.durationSec > 0) return track.durationSec
    const maxLineMs = lines.reduce((acc, l) => (l.timeMs !== null ? Math.max(acc, l.timeMs) : acc), 0)
    return maxLineMs > 0 ? maxLineMs / 1000 + 4 : 24
  }, [durationSec, track, lines])

  const seekToSec = useCallback(
    (sec: number) => {
      const clamped = Math.max(0, Math.min(effectiveDuration, sec))
      const audio = audioRef.current
      if (audio && track) {
        audio.currentTime = clamped
      }
      setCurrentTimeSec(clamped)
    },
    [effectiveDuration, track],
  )

  const togglePlayPause = useCallback(() => {
    const audio = audioRef.current
    if (!audio || !track) return
    if (audio.paused) {
      void audio.play().catch(() => {
        setIsPlaying(false)
      })
    } else {
      audio.pause()
    }
  }, [track])

  const seekDelta = useCallback(
    (deltaSec: number) => {
      const base = audioRef.current && track ? audioRef.current.currentTime : currentTimeSec
      seekToSec(base + deltaSec)
    },
    [currentTimeSec, seekToSec, track],
  )

  /* --------------------------------------------------------------------------
     LYRIC TIMELINE ACTIONS & TAP-TO-SYNC
     -------------------------------------------------------------------------- */

  const clampPointer = useCallback((idx: number, len: number) => {
    if (len <= 0) return 0
    return Math.max(0, Math.min(len, idx))
  }, [])

  const stampCurrentLine = useCallback(() => {
    if (lines.length === 0) return
    const targetIdx = activePointer >= lines.length ? lines.length - 1 : activePointer
    const nowSec = audioRef.current && track ? audioRef.current.currentTime : currentTimeSec
    const stampedMs = Math.max(0, Math.round(nowSec * 1000))

    setLines((prev) =>
      prev.map((line, i) => (i === targetIdx ? { ...line, timeMs: stampedMs } : line)),
    )
    setActivePointer((prev) => Math.min(lines.length, prev + 1))
  }, [activePointer, currentTimeSec, lines.length, track])

  const stepBackLine = useCallback(() => {
    setActivePointer((prev) => Math.max(0, prev - 1))
  }, [])

  // Keyboard shortcuts (ALWAYS ignores input/textarea/select/contentEditable)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return

      if (tapShortcutsEnabled && editorTab === 'timeline') {
        if (e.code === 'Space' || e.key === 'Enter') {
          e.preventDefault()
          stampCurrentLine()
          return
        }
        if (e.key === 'Backspace') {
          e.preventDefault()
          stepBackLine()
          return
        }
      } else if (e.code === 'Space') {
        e.preventDefault()
        togglePlayPause()
        return
      }

      if (e.key === 'ArrowLeft') {
        e.preventDefault()
        seekDelta(-3)
      } else if (e.key === 'ArrowRight') {
        e.preventDefault()
        seekDelta(3)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [editorTab, seekDelta, stampCurrentLine, stepBackLine, tapShortcutsEnabled, togglePlayPause])

  const updateLineTime = useCallback((id: string, nextMs: number | null) => {
    setLines((prev) =>
      prev.map((l) => (l.id === id ? { ...l, timeMs: nextMs === null ? null : Math.max(0, nextMs) } : l)),
    )
  }, [])

  const nudgeLineTime = useCallback((id: string, deltaMs: number) => {
    setLines((prev) =>
      prev.map((l) => {
        if (l.id !== id) return l
        const base = l.timeMs ?? Math.round(currentTimeSec * 1000)
        return { ...l, timeMs: Math.max(0, base + deltaMs) }
      }),
    )
  }, [currentTimeSec])

  const updateLineText = useCallback((id: string, text: string) => {
    setLines((prev) => prev.map((l) => (l.id === id ? { ...l, text } : l)))
  }, [])

  const insertLineAfter = useCallback(
    (index: number) => {
      const created: LyricLine = { id: nextId(), timeMs: null, text: '' }
      setLines((prev) => {
        const next = [...prev]
        next.splice(index + 1, 0, created)
        return next
      })
    },
    [nextId],
  )

  const duplicateLine = useCallback(
    (index: number) => {
      setLines((prev) => {
        const src = prev[index]
        if (!src) return prev
        const copyLine: LyricLine = {
          id: nextId(),
          timeMs: src.timeMs !== null ? src.timeMs + 500 : null,
          text: src.text,
        }
        const next = [...prev]
        next.splice(index + 1, 0, copyLine)
        return next
      })
    },
    [nextId],
  )

  const deleteLine = useCallback(
    (index: number) => {
      setLines((prev) => {
        const next = prev.filter((_, i) => i !== index)
        setActivePointer((ptr) => clampPointer(ptr > index ? ptr - 1 : ptr, next.length))
        return next
      })
    },
    [clampPointer],
  )

  const applyBatchShift = useCallback((deltaMs: number) => {
    if (!Number.isFinite(deltaMs) || deltaMs === 0) return
    setLines((prev) =>
      prev.map((l) => (l.timeMs !== null ? { ...l, timeMs: Math.max(0, l.timeMs + deltaMs) } : l)),
    )
  }, [])

  const sortLinesByTime = useCallback(() => {
    setLines((prev) => {
      const timed = prev
        .filter((l) => l.timeMs !== null)
        .sort((a, b) => (a.timeMs ?? 0) - (b.timeMs ?? 0))
      const untimed = prev.filter((l) => l.timeMs === null)
      return [...timed, ...untimed]
    })
  }, [])

  const removeEmptyLines = useCallback(() => {
    setLines((prev) => {
      const filtered = prev.filter((l) => l.text.trim().length > 0)
      setActivePointer((ptr) => clampPointer(ptr, filtered.length))
      return filtered
    })
  }, [clampPointer])

  const clearAllTimestamps = useCallback(() => {
    setLines((prev) => prev.map((l) => ({ ...l, timeMs: null })))
    setActivePointer(0)
  }, [])

  const loadSamplePreset = useCallback(
    (preset: SamplePreset) => {
      const nextLines = preset.lines.map((item) => ({
        id: nextId(),
        timeMs: item.timeMs,
        text: item.text,
      }))
      setLines(nextLines)
      setMeta({ ...preset.meta })
      setActivePointer(0)
      setRawDraft(serializeLrc(nextLines, preset.meta))
      showNotice(`${preset.label}`, 'success')
    },
    [nextId, showNotice],
  )

  const handleImportLyricsFile = useCallback(
    async (file: File) => {
      const text = await file.text()
      const parsed = parseLyricsImport(text, nextId)
      if (parsed.lines.length === 0) return
      setLines(parsed.lines)
      setMeta((prev) => ({
        title: parsed.meta.title ?? prev.title,
        artist: parsed.meta.artist ?? prev.artist,
        album: parsed.meta.album ?? prev.album,
        offsetMs: parsed.meta.offsetMs ?? prev.offsetMs,
      }))
      setRawDraft(text)
      setActivePointer(0)
      setEditorTab('timeline')
      showNotice(copy.importSuccess(parsed.lines.length, parsed.format), 'success')
    },
    [copy, nextId, showNotice],
  )

  const switchToRawTab = useCallback(() => {
    setRawDraft(serializeLrc(lines, meta))
    setEditorTab('raw')
  }, [lines, meta])

  const applyRawLyricsReplace = useCallback(() => {
    const parsed = parseLyricsImport(rawDraft, nextId)
    setLines(parsed.lines)
    if (
      parsed.meta.title !== undefined ||
      parsed.meta.artist !== undefined ||
      parsed.meta.album !== undefined ||
      parsed.meta.offsetMs !== undefined
    ) {
      setMeta((prev) => ({
        title: parsed.meta.title ?? prev.title,
        artist: parsed.meta.artist ?? prev.artist,
        album: parsed.meta.album ?? prev.album,
        offsetMs: parsed.meta.offsetMs ?? prev.offsetMs,
      }))
    }
    setActivePointer(0)
    setEditorTab('timeline')
  }, [nextId, rawDraft])

  const applyRawLyricsPreserve = useCallback(() => {
    const splitLines = rawDraft
      .replace(/^\uFEFF/, '')
      .replace(/\r\n?/g, '\n')
      .split('\n')

    const metaHeaderRegex = /^\[[a-zA-Z]{2,8}:[^\]]*\]$/
    const rawLines: string[] = []
    let sawHeader = false
    let inHeaderBlock = true

    for (const line of splitLines) {
      const trimmed = line.trim()
      if (metaHeaderRegex.test(trimmed)) {
        sawHeader = true
        continue
      }
      if (inHeaderBlock && sawHeader && trimmed === '') {
        inHeaderBlock = false
        continue
      }
      inHeaderBlock = false
      rawLines.push(stripLrcTags(line))
    }

    setLines((prev) =>
      rawLines.map((text, idx) => ({
        id: prev[idx]?.id ?? nextId(),
        timeMs: prev[idx]?.timeMs ?? null,
        text,
      })),
    )
    setEditorTab('timeline')
  }, [nextId, rawDraft])

  /* --------------------------------------------------------------------------
     SORTED TIMED LINES & KARAOKE COMPUTATIONS
     -------------------------------------------------------------------------- */

  const sortedTimedLines = useMemo(() => {
    return lines
      .filter((l): l is LyricLine & { timeMs: number } => l.timeMs !== null)
      .slice()
      .sort((a, b) => a.timeMs - b.timeMs)
  }, [lines])

  // Effective playback position taking LRC [offset:] into account
  const effectivePlayMs = Math.max(0, Math.round(currentTimeSec * 1000) + meta.offsetMs)

  const activeKaraokeIndex = useMemo(() => {
    if (sortedTimedLines.length === 0) return -1
    let active = -1
    for (let i = 0; i < sortedTimedLines.length; i++) {
      if (sortedTimedLines[i].timeMs <= effectivePlayMs + 20) {
        active = i
      } else {
        break
      }
    }
    return active
  }, [effectivePlayMs, sortedTimedLines])

  const activeKaraokeProgress = useMemo(() => {
    if (activeKaraokeIndex < 0 || sortedTimedLines.length === 0) return 0
    const curr = sortedTimedLines[activeKaraokeIndex]
    const next = sortedTimedLines[activeKaraokeIndex + 1]
    const startMs = curr.timeMs
    const endMs = next
      ? Math.max(startMs + 200, next.timeMs)
      : Math.max(startMs + 2500, effectiveDuration * 1000)
    const ratio = (effectivePlayMs - startMs) / Math.max(1, endMs - startMs)
    return Math.max(0, Math.min(1, ratio))
  }, [activeKaraokeIndex, effectiveDuration, effectivePlayMs, sortedTimedLines])

  // Auto-scroll Karaoke stage container smoothly without scrolling the outer page
  useEffect(() => {
    if (activeKaraokeIndex < 0) return
    const activeLine = sortedTimedLines[activeKaraokeIndex]
    if (!activeLine) return
    const container = karaokeBoxRef.current
    const el = karaokeItemRefs.current.get(activeLine.id)
    if (!container || !el) return
    const targetTop = el.offsetTop - container.clientHeight / 2 + el.clientHeight / 2
    container.scrollTo({
      top: Math.max(0, targetTop),
      behavior: 'smooth',
    })
  }, [activeKaraokeIndex, sortedTimedLines])

  /* --------------------------------------------------------------------------
     STATS & EXPORT OUTPUTS
     -------------------------------------------------------------------------- */

  const stats = useMemo(() => {
    const total = lines.length
    const synced = sortedTimedLines.length
    const pct = total > 0 ? Math.round((synced / total) * 100) : 0
    let avgSpanSec = '—'
    if (sortedTimedLines.length >= 2) {
      const spanMs =
        sortedTimedLines[sortedTimedLines.length - 1].timeMs - sortedTimedLines[0].timeMs
      avgSpanSec = (spanMs / (sortedTimedLines.length - 1) / 1000).toFixed(2)
    }
    return { total, synced, pct, avgSpanSec }
  }, [lines.length, sortedTimedLines])

  const exportOutput = useMemo(() => {
    if (exportFormat === 'lrc') return serializeLrc(lines, meta)
    if (exportFormat === 'srt') return serializeSrt(lines, effectiveDuration, meta.offsetMs)
    if (exportFormat === 'vtt') return serializeVtt(lines, effectiveDuration, meta.offsetMs)
    return serializePlainText(lines)
  }, [effectiveDuration, exportFormat, lines, meta])

  /* --------------------------------------------------------------------------
     INTERACTIVE WAVEFORM CANVAS RENDERING
     -------------------------------------------------------------------------- */

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const height = 120
    const width = Math.max(240, waveformWidth)
    canvas.width = Math.floor(width * dpr)
    canvas.height = Math.floor(height * dpr)
    canvas.style.width = `${width}px`
    canvas.style.height = `${height}px`
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

    const style = getComputedStyle(document.documentElement)
    const surfaceAlt = style.getPropertyValue('--pt-surface-alt').trim() || '#e4e0d5'
    const borderSubtle = style.getPropertyValue('--pt-border-subtle').trim() || 'rgba(0,0,0,0.2)'
    const inkMuted = style.getPropertyValue('--pt-ink-muted').trim() || '#666'
    const ink = style.getPropertyValue('--pt-ink').trim() || '#111'
    const accent = style.getPropertyValue('--pt-accent').trim() || '#a83a26'
    const accent2 = style.getPropertyValue('--pt-accent-2').trim() || '#1d354f'

    // Background
    ctx.fillStyle = surfaceAlt
    ctx.fillRect(0, 0, width, height)

    const topPad = 18
    const bottomPad = 16
    const waveHeight = height - topPad - bottomPad
    const midY = topPad + waveHeight / 2

    // Subtle time grid ticks
    ctx.strokeStyle = borderSubtle
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(0, midY)
    ctx.lineTo(width, midY)
    ctx.stroke()

    const dur = Math.max(0.1, effectiveDuration)
    const gridStep = dur <= 30 ? 2 : dur <= 90 ? 5 : dur <= 240 ? 15 : 30
    ctx.fillStyle = inkMuted
    ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace'
    ctx.textAlign = 'left'
    for (let s = 0; s <= dur; s += gridStep) {
      const x = (s / dur) * width
      ctx.strokeStyle = borderSubtle
      ctx.beginPath()
      ctx.moveTo(x, height - bottomPad)
      ctx.lineTo(x, height - bottomPad + 4)
      ctx.stroke()
      if (x < width - 34) {
        ctx.fillText(`${pad2(Math.floor(s / 60))}:${pad2(s % 60)}`, x + 3, height - 4)
      }
    }

    // Waveform bars
    const playProgress = Math.max(0, Math.min(1, currentTimeSec / dur))
    const playX = playProgress * width
    const peaks = track?.peaks
    const barCount = Math.max(60, Math.min(260, Math.floor(width / 3.5)))
    const barStep = width / barCount
    const barW = Math.max(1.5, barStep * 0.62)

    for (let i = 0; i < barCount; i++) {
      const x = i * barStep
      let amp = 0.08
      if (peaks && peaks.length > 0) {
        const startBucket = Math.floor((i / barCount) * peaks.length)
        const endBucket = Math.max(startBucket + 1, Math.floor(((i + 1) / barCount) * peaks.length))
        let maxP = 0
        for (let b = startBucket; b < endBucket && b < peaks.length; b++) {
          if (peaks[b] > maxP) maxP = peaks[b]
        }
        amp = Math.max(0.05, Math.min(1, maxP))
      } else {
        // Gentle idle waveform preview when no audio loaded yet
        amp = 0.08 + 0.05 * Math.abs(Math.sin(i * 0.25))
      }

      const h = Math.max(3, amp * (waveHeight - 6))
      ctx.fillStyle = x <= playX ? accent : inkMuted
      ctx.globalAlpha = x <= playX ? 0.9 : track ? 0.42 : 0.22
      ctx.fillRect(x, midY - h / 2, barW, h)
    }
    ctx.globalAlpha = 1

    // Synced lyric cue markers
    const activeCueId = activeKaraokeIndex >= 0 ? sortedTimedLines[activeKaraokeIndex]?.id : null
    for (let i = 0; i < sortedTimedLines.length; i++) {
      const cue = sortedTimedLines[i]
      const x = Math.max(1, Math.min(width - 1, (cue.timeMs / 1000 / dur) * width))
      const isActiveCue = cue.id === activeCueId

      ctx.strokeStyle = isActiveCue ? accent : accent2
      ctx.lineWidth = isActiveCue ? 2 : 1
      ctx.globalAlpha = isActiveCue ? 0.95 : 0.65
      ctx.beginPath()
      ctx.moveTo(x, topPad - 4)
      ctx.lineTo(x, height - bottomPad)
      ctx.stroke()

      // Small top marker diamond/dot
      ctx.fillStyle = isActiveCue ? accent : accent2
      ctx.beginPath()
      ctx.arc(x, topPad - 7, isActiveCue ? 3.5 : 2.5, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1

    // Hover crosshair
    if (hoverSec !== null) {
      const hx = Math.max(0, Math.min(width, (hoverSec / dur) * width))
      ctx.strokeStyle = ink
      ctx.globalAlpha = 0.45
      ctx.setLineDash([3, 3])
      ctx.beginPath()
      ctx.moveTo(hx, 0)
      ctx.lineTo(hx, height - bottomPad)
      ctx.stroke()
      ctx.setLineDash([])
      ctx.globalAlpha = 1
    }

    // Playhead cursor
    ctx.strokeStyle = accent
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(playX, 0)
    ctx.lineTo(playX, height - bottomPad)
    ctx.stroke()

    ctx.fillStyle = accent
    ctx.beginPath()
    ctx.moveTo(playX - 5, 0)
    ctx.lineTo(playX + 5, 0)
    ctx.lineTo(playX, 7)
    ctx.closePath()
    ctx.fill()
  }, [
    activeKaraokeIndex,
    currentTimeSec,
    effectiveDuration,
    hoverSec,
    sortedTimedLines,
    themeTick,
    track,
    waveformWidth,
  ])

  const secFromPointerEvent = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>): number => {
      const rect = e.currentTarget.getBoundingClientRect()
      const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)))
      return ratio * effectiveDuration
    },
    [effectiveDuration],
  )

  const handleWaveformPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    isScrubbingRef.current = true
    e.currentTarget.setPointerCapture(e.pointerId)
    seekToSec(secFromPointerEvent(e))
  }

  const handleWaveformPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const sec = secFromPointerEvent(e)
    setHoverSec(sec)
    if (isScrubbingRef.current) {
      seekToSec(sec)
    }
  }

  const handleWaveformPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isScrubbingRef.current) {
      isScrubbingRef.current = false
      try {
        e.currentTarget.releasePointerCapture(e.pointerId)
      } catch {
        // ignore if not captured
      }
    }
  }

  /* --------------------------------------------------------------------------
     RENDER
     -------------------------------------------------------------------------- */

  const activePointerLine = lines[activePointer] ?? null

  return (
    <div className="space-y-4">
      {/* Hidden native audio player & file inputs */}
      <audio
        ref={audioRef}
        src={track?.url}
        preload="metadata"
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onEnded={() => setIsPlaying(false)}
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration
          if (Number.isFinite(d) && d > 0) {
            setDurationSec(d)
          }
        }}
        onTimeUpdate={(e) => {
          if (!isPlaying) {
            setCurrentTimeSec(e.currentTarget.currentTime)
          }
        }}
      />
      <input
        ref={audioFileInputRef}
        type="file"
        accept="audio/*,.mp3,.wav,.m4a,.ogg,.flac,.webm"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) void loadAudioFile(f)
          e.currentTarget.value = ''
        }}
      />
      <input
        ref={lyricsFileInputRef}
        type="file"
        accept=".lrc,.srt,.vtt,.txt,text/plain"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) void handleImportLyricsFile(f)
          e.currentTarget.value = ''
        }}
      />

      {/* Top Stats Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label={copy.statTotalLines} value={stats.total} sub={meta.title || '—'} />
        <StatTile
          label={copy.statSynced}
          value={`${stats.synced} / ${stats.total}`}
          sub={copy.statSyncedPct(stats.pct)}
        />
        <StatTile
          label={copy.statDuration}
          value={track ? formatLrcTimestamp(effectiveDuration * 1000) : copy.statNoAudio}
          sub={track ? `${(track.sampleRate / 1000).toFixed(1)} kHz · ${track.channels}ch` : copy.supportedFormats}
        />
        <StatTile
          label={copy.statSpanOffset}
          value={stats.avgSpanSec === '—' ? '—' : `${stats.avgSpanSec}s`}
          sub={copy.statOffsetSub(meta.offsetMs)}
        />
      </div>

      {/* Audio Deck & Interactive Waveform */}
      <ToolPanel
        eyebrow={copy.audioEyebrow}
        title={copy.audioTitle}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ToolButton
              variant="secondary"
              size="sm"
              onClick={handleGenerateDemoTrack}
              disabled={isGeneratingDemo}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{isGeneratingDemo ? copy.generatingDemo : copy.generateDemo}</span>
            </ToolButton>
            <ToolButton
              variant="primary"
              size="sm"
              onClick={() => audioFileInputRef.current?.click()}
            >
              <Upload className="h-3.5 w-3.5" />
              <span>{copy.uploadAudio}</span>
            </ToolButton>
          </div>
        }
      >
        {/* Drag-drop zone & track status */}
        <div
          onDragOver={(e) => {
            e.preventDefault()
            setIsDraggingAudio(true)
          }}
          onDragLeave={() => setIsDraggingAudio(false)}
          onDrop={(e) => {
            e.preventDefault()
            setIsDraggingAudio(false)
            const file = e.dataTransfer.files?.[0]
            if (file) void loadAudioFile(file)
          }}
          className={cn(
            'mb-3 flex flex-wrap items-center justify-between gap-2 border px-3 py-2 text-xs transition-colors',
            isDraggingAudio
              ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)]'
              : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)]',
          )}
        >
          <div className="flex min-w-0 items-center gap-2">
            <FileAudio className="h-4 w-4 shrink-0 text-[var(--pt-accent)]" />
            {track ? (
              <span className="truncate font-medium text-[var(--pt-ink)]">{track.name}</span>
            ) : (
              <span className="text-[var(--pt-ink-muted)]">{copy.noAudioBanner}</span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {statusNotice && <ToolBadge tone={statusTone}>{statusNotice}</ToolBadge>}
            {!track && (
              <span className="hidden text-xs text-[var(--pt-ink-muted)] sm:inline">
                {copy.dropHint}
              </span>
            )}
          </div>
        </div>

        {/* Interactive Canvas Waveform */}
        <div ref={waveformWrapRef} className="relative overflow-hidden border border-[var(--pt-border)]">
          <canvas
            ref={canvasRef}
            onPointerDown={handleWaveformPointerDown}
            onPointerMove={handleWaveformPointerMove}
            onPointerUp={handleWaveformPointerUp}
            onPointerLeave={() => setHoverSec(null)}
            className="block w-full cursor-ew-resize touch-none"
          />
          {hoverSec !== null && (
            <div className="pointer-events-none absolute top-1.5 right-2 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-1.5 py-0.5 pt-mono text-xs text-[var(--pt-ink)]">
              [{formatLrcTimestamp(hoverSec * 1000)}]
            </div>
          )}
        </div>
        <p className="mt-1.5 text-xs text-[var(--pt-ink-muted)]">{copy.waveformHint}</p>

        {/* Transport Controls Row */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--pt-border-subtle)] pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <ToolButton
              variant="primary"
              size="md"
              onClick={togglePlayPause}
              disabled={!track}
              className="min-w-[92px]"
            >
              {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              <span>{isPlaying ? copy.pause : copy.play}</span>
            </ToolButton>
            <ToolButton variant="ghost" size="sm" onClick={() => seekDelta(-3)} disabled={!track}>
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{copy.rewind3s}</span>
            </ToolButton>
            <ToolButton variant="ghost" size="sm" onClick={() => seekDelta(3)} disabled={!track}>
              <RotateCw className="h-3.5 w-3.5" />
              <span>{copy.forward3s}</span>
            </ToolButton>

            {/* Live [mm:ss.xx] Readout */}
            <div className="border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-2.5 py-1.5 pt-mono text-xs font-bold tabular-nums text-[var(--pt-ink)]">
              <span className="text-[var(--pt-accent)]">
                [{formatLrcTimestamp(currentTimeSec * 1000)}]
              </span>
              <span className="mx-1 text-[var(--pt-ink-muted)]">/</span>
              <span className="text-[var(--pt-ink-muted)]">
                [{formatLrcTimestamp(effectiveDuration * 1000)}]
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Speed Selector */}
            <div className="flex items-center gap-1.5">
              <span className="pt-label">{copy.speedLabel}</span>
              <div className="flex items-center gap-1">
                {PLAYBACK_RATES.map((rate) => (
                  <button
                    key={rate}
                    type="button"
                    onClick={() => setPlaybackRate(rate)}
                    className={cn(
                      'cursor-pointer border px-1.5 py-1 pt-mono text-xs font-semibold transition-colors',
                      playbackRate === rate
                        ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                        : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-border)]',
                    )}
                  >
                    {rate}×
                  </button>
                ))}
              </div>
            </div>

            {/* Loop Toggle */}
            <ToolToggle checked={loopEnabled} onChange={setLoopEnabled} label={copy.loopLabel} />

            {/* Volume Control */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                aria-label={copy.volumeLabel}
                className="cursor-pointer p-1 text-[var(--pt-ink-soft)] hover:text-[var(--pt-ink)]"
              >
                {muted || volume === 0 ? (
                  <VolumeX className="h-4 w-4" />
                ) : (
                  <Volume2 className="h-4 w-4" />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={muted ? 0 : volume}
                onChange={(e) => {
                  const next = Number.parseFloat(e.target.value)
                  setVolume(next)
                  if (next > 0 && muted) setMuted(false)
                }}
                aria-label={copy.volumeLabel}
                className="w-20 accent-[var(--pt-accent)]"
              />
            </div>
          </div>
        </div>
      </ToolPanel>

      {/* Main Workspace Grid: Timeline Editor + Live Karaoke Stage */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* LEFT (7 cols): Tap-to-Sync Lyrics Timeline Editor */}
        <ToolPanel
          className="xl:col-span-7"
          eyebrow={copy.editorEyebrow}
          title={copy.editorTitle}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <ToolButton
                variant={editorTab === 'timeline' ? 'primary' : 'ghost'}
                size="sm"
                onClick={() => setEditorTab('timeline')}
              >
                <ListMusic className="h-3.5 w-3.5" />
                <span>{copy.tabTimeline}</span>
              </ToolButton>
              <ToolButton
                variant={editorTab === 'raw' ? 'primary' : 'ghost'}
                size="sm"
                onClick={switchToRawTab}
              >
                <FileText className="h-3.5 w-3.5" />
                <span>{copy.tabRaw}</span>
              </ToolButton>
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => lyricsFileInputRef.current?.click()}
              >
                <FileUp className="h-3.5 w-3.5" />
                <span>{copy.importFile}</span>
              </ToolButton>
            </div>
          }
        >
          {/* Sample Songs Preset Strip */}
          <div className="mb-3 flex flex-wrap items-center gap-1.5 border-b border-[var(--pt-border-subtle)] pb-3">
            <span className="pt-label mr-1 flex items-center gap-1">
              <Music className="h-3 w-3" />
              {copy.sampleLabel}:
            </span>
            {samplePresets.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => loadSamplePreset(preset)}
                className="inline-flex cursor-pointer items-center gap-1.5 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-2.5 py-1 text-xs font-medium text-[var(--pt-ink)] transition-colors hover:border-[var(--pt-accent)] hover:bg-[var(--pt-accent-soft)]"
              >
                <span>{preset.label}</span>
                <span className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                  {preset.badge}
                </span>
              </button>
            ))}
          </div>

          {editorTab === 'timeline' ? (
            <div className="space-y-3">
              {/* Tactile Tap-to-Sync Command Deck */}
              <div className="border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="pt-label">{copy.tapBarTitle}</span>
                      <ToolBadge tone="accent">
                        {activePointerLine
                          ? copy.activeLineLabel(activePointer + 1, lines.length)
                          : copy.allLinesDone}
                      </ToolBadge>
                    </div>
                    <div className="mt-1 truncate text-sm font-semibold text-[var(--pt-ink)]">
                      {activePointerLine
                        ? activePointerLine.text || '♪ (Empty / Instrumental Line)'
                        : copy.allLinesDone}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <ToolButton
                      variant="ghost"
                      size="sm"
                      onClick={stepBackLine}
                      disabled={activePointer <= 0}
                    >
                      <StepBack className="h-3.5 w-3.5" />
                      <span>{copy.stepBackBtn}</span>
                    </ToolButton>
                    {activePointer >= lines.length && lines.length > 0 ? (
                      <ToolButton
                        variant="secondary"
                        size="md"
                        onClick={() => setActivePointer(0)}
                      >
                        <Repeat className="h-4 w-4" />
                        <span>{copy.restartCursor}</span>
                      </ToolButton>
                    ) : (
                      <ToolButton
                        variant="primary"
                        size="md"
                        onClick={stampCurrentLine}
                        disabled={lines.length === 0}
                        className="px-5 py-2.5 text-sm font-bold"
                      >
                        <Clock className="h-4 w-4" />
                        <span>{copy.stampBtn}</span>
                        <span className="ml-1 border border-current/30 px-1.5 py-0.5 pt-mono text-[0.75rem] opacity-90">
                          Space
                        </span>
                      </ToolButton>
                    )}
                  </div>
                </div>
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--pt-border-subtle)] pt-2">
                  <ToolToggle
                    checked={tapShortcutsEnabled}
                    onChange={setTapShortcutsEnabled}
                    label={copy.shortcutsToggle}
                  />
                  <span className="flex items-center gap-1 text-xs text-[var(--pt-ink-muted)]">
                    <Keyboard className="h-3 w-3" />
                    {copy.shortcutsHint}
                  </span>
                </div>
              </div>

              {/* Batch Shift & Utility Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-elevated)] px-3 py-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--pt-ink-muted)]" />
                  <span className="pt-label">{copy.batchShiftLabel}</span>
                  <ToolInput
                    size="sm"
                    type="number"
                    step={50}
                    value={batchShiftInput}
                    onChange={(e) => setBatchShiftInput(e.target.value)}
                    className="pt-mono w-20 px-2 py-1"
                  />
                  <ToolButton
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      const val = Number.parseInt(batchShiftInput, 10)
                      if (Number.isFinite(val)) applyBatchShift(val)
                    }}
                  >
                    {copy.applyShift}
                  </ToolButton>
                  <div className="flex items-center gap-1">
                    {[-500, -100, 100, 500].map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => applyBatchShift(d)}
                        className="cursor-pointer border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-1.5 py-0.5 pt-mono text-[0.75rem] font-medium text-[var(--pt-ink-soft)] hover:border-[var(--pt-border)] hover:text-[var(--pt-ink)]"
                      >
                        {d > 0 ? `+${d}` : d}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <ToolButton variant="ghost" size="sm" onClick={sortLinesByTime}>
                    <ArrowDownUp className="h-3 w-3" />
                    <span>{copy.sortByTime}</span>
                  </ToolButton>
                  <ToolButton variant="ghost" size="sm" onClick={removeEmptyLines}>
                    <Wand2 className="h-3 w-3" />
                    <span>{copy.removeEmpty}</span>
                  </ToolButton>
                  <ToolButton variant="ghost" size="sm" onClick={clearAllTimestamps}>
                    <Eraser className="h-3 w-3" />
                    <span>{copy.stripTimestamps}</span>
                  </ToolButton>
                </div>
              </div>

              {/* Timeline Rows List */}
              <div className="max-h-[460px] space-y-1.5 overflow-y-auto pr-1">
                {lines.map((line, idx) => {
                  const isPointer = idx === activePointer
                  const isCurrentlyPlaying =
                    activeKaraokeIndex >= 0 && sortedTimedLines[activeKaraokeIndex]?.id === line.id

                  return (
                    <div
                      key={line.id}
                      className={cn(
                        'flex flex-wrap items-center gap-1.5 border px-2 py-1.5 transition-colors sm:flex-nowrap',
                        isPointer
                          ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)]'
                          : isCurrentlyPlaying
                            ? 'border-[var(--pt-accent-2)] bg-[var(--pt-surface-elevated)]'
                            : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] hover:border-[var(--pt-border)]',
                      )}
                    >
                      {/* Line pointer button */}
                      <button
                        type="button"
                        onClick={() => setActivePointer(idx)}
                        title={copy.activeLineLabel(idx + 1, lines.length)}
                        className={cn(
                          'flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center border pt-mono text-xs font-bold transition-colors',
                          isPointer
                            ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                            : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                        )}
                      >
                        {idx + 1}
                      </button>

                      {/* Seek to line button */}
                      <button
                        type="button"
                        disabled={line.timeMs === null}
                        onClick={() => {
                          if (line.timeMs !== null) {
                            seekToSec(line.timeMs / 1000)
                          }
                        }}
                        title={copy.seekToLineTitle}
                        className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-accent)] hover:text-[var(--pt-accent)] disabled:cursor-not-allowed disabled:opacity-35"
                      >
                        <Play className="h-3 w-3" />
                      </button>

                      {/* Inline Editable Timestamp */}
                      <TimestampInput
                        valueMs={line.timeMs}
                        onCommit={(nextMs) => updateLineTime(line.id, nextMs)}
                        ariaLabel={`${copy.colTime} #${idx + 1}`}
                      />

                      {/* Quick Micro-Nudge Buttons */}
                      <div className="flex shrink-0 items-center gap-0.5">
                        {([-200, -50, 50, 200] as const).map((delta) => (
                          <button
                            key={delta}
                            type="button"
                            onClick={() => nudgeLineTime(line.id, delta)}
                            title={copy.nudgeTitle(delta)}
                            className="cursor-pointer border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-1 py-1 pt-mono text-[0.75rem] text-[var(--pt-ink-muted)] hover:border-[var(--pt-border)] hover:text-[var(--pt-ink)]"
                          >
                            {delta > 0 ? `+${delta}` : delta}
                          </button>
                        ))}
                      </div>

                      {/* Inline Lyric Text Input */}
                      <input
                        type="text"
                        value={line.text}
                        onChange={(e) => updateLineText(line.id, e.target.value)}
                        placeholder={copy.lyricPlaceholder}
                        aria-label={`${copy.colLyric} #${idx + 1}`}
                        className="pt-input min-w-[140px] flex-1 px-2.5 py-1 text-xs"
                      />

                      {/* Row Actions */}
                      <div className="flex shrink-0 items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => insertLineAfter(idx)}
                          title={copy.insertBelowTitle}
                          className="cursor-pointer p-1 text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => duplicateLine(idx)}
                          title={copy.duplicateTitle}
                          className="cursor-pointer p-1 text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => updateLineTime(line.id, null)}
                          disabled={line.timeMs === null}
                          title={copy.clearTimeTitle}
                          className="cursor-pointer p-1 text-[var(--pt-ink-muted)] hover:text-[var(--pt-warning)] disabled:opacity-30"
                        >
                          <Eraser className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteLine(idx)}
                          title={copy.deleteLineTitle}
                          className="cursor-pointer p-1 text-[var(--pt-ink-muted)] hover:text-[var(--pt-danger)]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>

              <div className="flex justify-end pt-1">
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => insertLineAfter(lines.length - 1)}
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{copy.addLine}</span>
                </ToolButton>
              </div>
            </div>
          ) : (
            /* RAW LYRICS & IMPORT TAB */
            <div className="space-y-3">
              <ToolField
                label={copy.rawLyricsLabel}
                hint={copy.rawLyricsHint}
                actions={
                  <div className="flex flex-wrap items-center gap-1.5">
                    <ToolButton
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setRawDraft((prev) =>
                          prev
                            .split('\n')
                            .map((l) => stripLrcTags(l))
                            .join('\n'),
                        )
                      }
                    >
                      <Eraser className="h-3 w-3" />
                      <span>{copy.stripTagsInRaw}</span>
                    </ToolButton>
                    <ToolButton
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setRawDraft((prev) =>
                          prev
                            .split('\n')
                            .filter((l) => l.trim().length > 0)
                            .join('\n'),
                        )
                      }
                    >
                      <Wand2 className="h-3 w-3" />
                      <span>{copy.removeEmptyInRaw}</span>
                    </ToolButton>
                  </div>
                }
              >
                <ToolTextarea
                  rows={14}
                  value={rawDraft}
                  onChange={(e) => setRawDraft(e.target.value)}
                  placeholder={copy.rawPlaceholder}
                  className="pt-mono text-xs leading-relaxed"
                />
              </ToolField>

              <div className="flex flex-wrap items-center gap-2">
                <ToolButton variant="primary" size="md" onClick={applyRawLyricsReplace}>
                  <ListMusic className="h-4 w-4" />
                  <span>{copy.applyRawReplace}</span>
                </ToolButton>
                <ToolButton variant="secondary" size="md" onClick={applyRawLyricsPreserve}>
                  <Clock className="h-4 w-4" />
                  <span>{copy.applyRawPreserve}</span>
                </ToolButton>
              </div>
            </div>
          )}
        </ToolPanel>

        {/* RIGHT (5 cols): Live Karaoke Stage Preview */}
        <ToolPanel
          dark
          className="flex flex-col xl:col-span-5"
          eyebrow={copy.karaokeEyebrow}
          title={copy.karaokeTitle}
          actions={
            <div className="flex items-center gap-1.5">
              <ToolBadge tone="accent">
                <Mic2 className="h-3 w-3" />
                <span>
                  {sortedTimedLines.length > 0 && activeKaraokeIndex >= 0
                    ? copy.karaokeLineCounter(activeKaraokeIndex + 1, sortedTimedLines.length)
                    : `0 / ${sortedTimedLines.length}`}
                </span>
              </ToolBadge>
              <button
                type="button"
                disabled={activeKaraokeIndex <= 0}
                onClick={() => {
                  const prev = sortedTimedLines[Math.max(0, activeKaraokeIndex - 1)]
                  if (prev) seekToSec(Math.max(0, (prev.timeMs - meta.offsetMs) / 1000))
                }}
                aria-label="Previous cue"
                className="cursor-pointer border border-white/20 p-1 text-[var(--pt-surface-dark-ink)] hover:border-white/50 disabled:opacity-30"
              >
                <ChevronUp className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={activeKaraokeIndex >= sortedTimedLines.length - 1}
                onClick={() => {
                  const next = sortedTimedLines[activeKaraokeIndex + 1]
                  if (next) seekToSec(Math.max(0, (next.timeMs - meta.offsetMs) / 1000))
                }}
                aria-label="Next cue"
                className="cursor-pointer border border-white/20 p-1 text-[var(--pt-surface-dark-ink)] hover:border-white/50 disabled:opacity-30"
              >
                <ChevronDown className="h-3.5 w-3.5" />
              </button>
            </div>
          }
        >
          {/* Active Line Spotlight Banner */}
          <div className="mb-3 border border-white/20 bg-black/20 p-3">
            <div className="flex items-center justify-between gap-2 pt-mono text-xs text-[var(--pt-surface-dark-muted)]">
              <span>{meta.title || 'Untitled Track'}</span>
              <span>[{formatLrcTimestamp(currentTimeSec * 1000)}]</span>
            </div>
            <div className="mt-2 min-h-[2.75rem] text-center text-lg font-bold leading-snug text-[var(--pt-surface-dark-ink)]">
              {activeKaraokeIndex >= 0
                ? sortedTimedLines[activeKaraokeIndex]?.text || '♪'
                : copy.karaokeWaiting}
            </div>
            {/* Progress Bar to Next Synced Cue */}
            <div className="mt-2.5 h-1.5 w-full overflow-hidden bg-white/15">
              <div
                className="h-full bg-[var(--pt-accent)] transition-[width] duration-75"
                style={{ width: `${Math.round(activeKaraokeProgress * 100)}%` }}
              />
            </div>
          </div>

          {/* Scrollable Synchronized Lyrics List */}
          <div
            ref={karaokeBoxRef}
            className="relative flex-1 space-y-1.5 overflow-y-auto border border-white/15 bg-black/15 p-3"
            style={{ maxHeight: 420, minHeight: 300 }}
          >
            {sortedTimedLines.length === 0 ? (
              <div className="flex h-full min-h-[240px] flex-col items-center justify-center gap-2 text-center text-xs text-[var(--pt-surface-dark-muted)]">
                <Mic2 className="h-6 w-6 opacity-50" />
                <p className="max-w-xs">{copy.karaokeNoSynced}</p>
              </div>
            ) : (
              sortedTimedLines.map((cue, idx) => {
                const isActive = idx === activeKaraokeIndex
                const isPast = idx < activeKaraokeIndex

                return (
                  <button
                    key={cue.id}
                    ref={(node) => {
                      if (node) karaokeItemRefs.current.set(cue.id, node)
                      else karaokeItemRefs.current.delete(cue.id)
                    }}
                    type="button"
                    onClick={() => {
                      const seekMs = Math.max(0, cue.timeMs - meta.offsetMs)
                      seekToSec(seekMs / 1000)
                    }}
                    className={cn(
                      'group flex w-full cursor-pointer items-baseline gap-3 border px-3 py-2 text-left transition-all',
                      isActive
                        ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                        : isPast
                          ? 'border-transparent bg-transparent text-[var(--pt-surface-dark-muted)] opacity-60 hover:border-white/20 hover:opacity-90'
                          : 'border-transparent bg-white/5 text-[var(--pt-surface-dark-ink)] opacity-85 hover:border-white/25 hover:opacity-100',
                    )}
                  >
                    <span className="shrink-0 pt-mono text-xs opacity-80">
                      [{formatLrcTimestamp(cue.timeMs)}]
                    </span>
                    <span
                      className={cn(
                        'flex-1 transition-all',
                        isActive ? 'text-base font-bold leading-snug' : 'text-sm leading-snug',
                      )}
                    >
                      {cue.text || '♪'}
                    </span>
                  </button>
                )
              })
            )}
          </div>

          <p className="mt-2 text-xs text-[var(--pt-surface-dark-muted)]">{copy.karaokeHint}</p>
        </ToolPanel>
      </div>

      {/* Bottom Grid: ID3 Metadata + Multi-Format Live Export */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Metadata Panel (4 cols) */}
        <ToolPanel className="lg:col-span-4" eyebrow={copy.metaEyebrow} title={copy.metaTitle}>
          <div className="space-y-3">
            <ToolField label={copy.metaSongTitle}>
              <ToolInput
                value={meta.title}
                onChange={(e) => setMeta((m) => ({ ...m, title: e.target.value }))}
                placeholder="Song Title"
              />
            </ToolField>
            <ToolField label={copy.metaArtist}>
              <ToolInput
                value={meta.artist}
                onChange={(e) => setMeta((m) => ({ ...m, artist: e.target.value }))}
                placeholder="Artist Name"
              />
            </ToolField>
            <ToolField label={copy.metaAlbum}>
              <ToolInput
                value={meta.album}
                onChange={(e) => setMeta((m) => ({ ...m, album: e.target.value }))}
                placeholder="Album Name"
              />
            </ToolField>
            <ToolField label={copy.metaOffset} hint={copy.metaOffsetHint}>
              <div className="flex items-center gap-2">
                <ToolInput
                  type="number"
                  step={50}
                  value={meta.offsetMs}
                  onChange={(e) => {
                    const next = Number.parseInt(e.target.value, 10)
                    setMeta((m) => ({ ...m, offsetMs: Number.isFinite(next) ? next : 0 }))
                  }}
                  className="pt-mono flex-1"
                />
                <ToolSelect
                  aria-label={copy.metaOffset}
                  value=""
                  onChange={(e) => {
                    const delta = Number.parseInt(e.target.value, 10)
                    if (Number.isFinite(delta)) {
                      setMeta((m) => ({ ...m, offsetMs: delta === 0 ? 0 : m.offsetMs + delta }))
                    }
                  }}
                  className="w-28 text-xs"
                >
                  <option value="" disabled>
                    Preset
                  </option>
                  <option value="-250">-250 ms</option>
                  <option value="-100">-100 ms</option>
                  <option value="0">Reset 0</option>
                  <option value="100">+100 ms</option>
                  <option value="250">+250 ms</option>
                </ToolSelect>
              </div>
            </ToolField>
          </div>
        </ToolPanel>

        {/* Export Panel (8 cols) */}
        <ToolPanel
          className="lg:col-span-8"
          eyebrow={copy.exportEyebrow}
          title={copy.exportTitle}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <CopyButton value={exportOutput} />
              <ToolButton
                variant="primary"
                size="sm"
                disabled={!exportOutput.trim()}
                onClick={() => {
                  const base = slugifyFilename(meta.title)
                  downloadTextFile(exportOutput, `${base}.${exportFormat}`)
                }}
              >
                <Download className="h-3.5 w-3.5" />
                <span>{copy.downloadBtn(exportFormat)}</span>
              </ToolButton>
            </div>
          }
        >
          {/* Format Tabs */}
          <div className="mb-3 flex flex-wrap items-center gap-1.5">
            {(['lrc', 'srt', 'vtt', 'txt'] as const).map((fmt) => (
              <ToolButton
                key={fmt}
                variant={exportFormat === fmt ? 'primary' : 'ghost'}
                size="sm"
                onClick={() => setExportFormat(fmt)}
              >
                {copy.formatLabels[fmt]}
              </ToolButton>
            ))}
          </div>

          <CodeOutput
            value={exportOutput}
            placeholder={copy.exportEmptyHint}
            copyable={false}
            className="max-h-[300px] overflow-y-auto"
          />
        </ToolPanel>
      </div>
    </div>
  )
}
