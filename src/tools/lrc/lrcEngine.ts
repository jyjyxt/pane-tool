export interface LyricLine {
  id: string
  timeMs: number | null
  text: string
}

export interface LrcMetadata {
  title: string
  artist: string
  album: string
  offsetMs: number
}

export type ExportFormat = 'lrc' | 'srt' | 'vtt' | 'txt'
export type SampleId = 'synthwave' | 'lantern' | 'espresso'

export interface SamplePreset {
  id: SampleId
  label: string
  badge: string
  meta: LrcMetadata
  lines: Array<{ timeMs: number | null; text: string }>
}

export interface ParsedLyricsResult {
  lines: LyricLine[]
  meta: Partial<LrcMetadata>
  format: ExportFormat
  strippedWordTags: boolean
}

export interface TimedCue {
  startMs: number
  endMs: number
  text: string
}

export interface KaraokeState {
  activeIndices: number[]
  activeIds: Set<string>
  firstActiveIndex: number
  lastActiveIndex: number
  progress: number
}

export const MAX_TIMESTAMP_MS = 359_999_999
export const MAX_OFFSET_MS = 600_000
export const BILINGUAL_TOLERANCE_MS = 50

const LRC_TIME_TAG_GLOBAL = /\[(\d{1,4}):(\d{2})(?:[.:](\d{1,4}))?\]/g
const LRC_TIME_TAG_TEST = /\[\d{1,4}:\d{2}(?:[.:]\d{1,4})?\]/
const LRC_WORD_TAG_GLOBAL = /<\d{1,4}:\d{2}(?:[.:]\d{1,4})?>/g
const LRC_WORD_TAG_TEST = /<\d{1,4}:\d{2}(?:[.:]\d{1,4})?>/
const VTT_WORD_TAG_GLOBAL = /<\d{1,3}:\d{2}(?::\d{2})?[.,]\d{1,4}>/g
const VTT_WORD_TAG_TEST = /<\d{1,3}:\d{2}(?::\d{2})?[.,]\d{1,4}>/
const KNOWN_SUBTITLE_TAG_REGEX =
  /<\/?(?:i|b|u|font|c|v|ruby|rt|lang|span)\b[^>]*>|\{\\[^}]+\}/gi
const LRC_KNOWN_META_REGEX = /^\[(ti|ar|al|offset):([^\]]*)\]$/i
const LRC_ANY_META_REGEX = /^\[[a-zA-Z]{2,8}:[^\]]*\]$/
const SRT_VTT_CUE_ARROW_TEST =
  /(?:^|\n)\s*\d{1,3}:\d{2}(?::\d{2})?[.,]\d{1,4}\s*-->\s*\d{1,3}:\d{2}/

/* ============================================================================
   TIME FORMATTING & PARSING HELPERS
   ============================================================================ */

export function pad2(n: number): string {
  if (!Number.isFinite(n)) return '00'
  return String(Math.max(0, Math.floor(n))).padStart(2, '0')
}

export function pad3(n: number): string {
  if (!Number.isFinite(n)) return '000'
  return String(Math.max(0, Math.floor(n))).padStart(3, '0')
}

export function clampTimestampMs(ms: number): number {
  if (!Number.isFinite(ms)) return 0
  return Math.max(0, Math.min(MAX_TIMESTAMP_MS, Math.round(ms)))
}

export function clampOffsetMs(ms: number): number {
  if (!Number.isFinite(ms)) return 0
  return Math.max(-MAX_OFFSET_MS, Math.min(MAX_OFFSET_MS, Math.round(ms)))
}

export function formatLrcTimestamp(ms: number): string {
  const clamped = clampTimestampMs(ms)
  // Round total centiseconds first to prevent :60 / .100 rollover
  const totalCs = Math.min(Math.floor(MAX_TIMESTAMP_MS / 10), Math.round(clamped / 10))
  const cs = totalCs % 100
  const totalSec = Math.floor(totalCs / 100)
  const sec = totalSec % 60
  const min = Math.floor(totalSec / 60)
  return `${pad2(min)}:${pad2(sec)}.${pad2(cs)}`
}

export function formatSrtTime(ms: number, sep: ',' | '.'): string {
  // Round total ms first (via clampTimestampMs) to prevent :60 / .1000 rollover
  const clamped = clampTimestampMs(ms)
  const hours = Math.floor(clamped / 3_600_000)
  const mins = Math.floor((clamped % 3_600_000) / 60_000)
  const secs = Math.floor((clamped % 60_000) / 1000)
  const millis = clamped % 1000
  return `${pad2(hours)}:${pad2(mins)}:${pad2(secs)}${sep}${pad3(millis)}`
}

function parseFracToMs(fracStr?: string): number {
  if (!fracStr) return 0
  const num = Number(`0.${fracStr}`)
  return Number.isFinite(num) ? Math.round(num * 1000) : 0
}

export function parseTimestampInput(raw: string): number | null {
  const cleaned = raw.trim().replace(/^\[|\]$/g, '').trim().replace(',', '.')
  if (!cleaned) return null

  // Pure seconds: e.g. "12", "12.5", "12.3456"
  if (/^\d{1,6}(?:\.\d{1,4})?$/.test(cleaned)) {
    const secs = Number(cleaned)
    return Number.isFinite(secs) ? clampTimestampMs(secs * 1000) : null
  }

  // mm:ss or mm:ss.ffff
  const mmssMatch = cleaned.match(/^(\d{1,4}):(\d{1,2})(?:\.(\d{1,4}))?$/)
  if (mmssMatch) {
    const mins = Number.parseInt(mmssMatch[1], 10)
    const secs = Number.parseInt(mmssMatch[2], 10)
    const ms = parseFracToMs(mmssMatch[3])
    if (!Number.isFinite(mins) || !Number.isFinite(secs)) return null
    return clampTimestampMs(mins * 60_000 + secs * 1000 + ms)
  }

  // hh:mm:ss or hh:mm:ss.ffff
  const hhmmssMatch = cleaned.match(/^(\d{1,3}):(\d{1,2}):(\d{1,2})(?:\.(\d{1,4}))?$/)
  if (hhmmssMatch) {
    const hrs = Number.parseInt(hhmmssMatch[1], 10)
    const mins = Number.parseInt(hhmmssMatch[2], 10)
    const secs = Number.parseInt(hhmmssMatch[3], 10)
    const ms = parseFracToMs(hhmmssMatch[4])
    if (!Number.isFinite(hrs) || !Number.isFinite(mins) || !Number.isFinite(secs)) return null
    return clampTimestampMs(hrs * 3_600_000 + mins * 60_000 + secs * 1000 + ms)
  }

  return null
}

export function parseLrcTimeTag(minStr: string, secStr: string, fracStr?: string): number {
  const mins = Number.parseInt(minStr, 10) || 0
  const secs = Number.parseInt(secStr, 10) || 0
  const ms = parseFracToMs(fracStr)
  return clampTimestampMs(mins * 60_000 + secs * 1000 + ms)
}

export function normalizeLineEndings(content: string): string {
  return content.replace(/^\uFEFF/, '').replace(/\r\n?|\u2028|\u2029/g, '\n')
}

export function hasEnhancedLrcWordTags(content: string): boolean {
  return LRC_WORD_TAG_TEST.test(content)
}

export function stripLrcTags(line: string): string {
  return line
    .replace(LRC_TIME_TAG_GLOBAL, '')
    .replace(LRC_WORD_TAG_GLOBAL, '')
    .trim()
}

export function stripSubtitleMarkup(text: string): { text: string; strippedWordTags: boolean } {
  const strippedWordTags = VTT_WORD_TAG_TEST.test(text)
  const cleaned = text
    .replace(VTT_WORD_TAG_GLOBAL, '')
    .replace(KNOWN_SUBTITLE_TAG_REGEX, '')
    .trim()
  return { text: cleaned, strippedWordTags }
}

/* ============================================================================
   UNIFIED LRC HEADER / BODY EXTRACTION & MULTI-FORMAT IMPORTER
   ============================================================================ */

export function extractLrcHeadersAndBody(content: string): {
  meta: Partial<LrcMetadata>
  bodyLines: string[]
  sawHeader: boolean
} {
  const normalized = normalizeLineEndings(content)
  const rawSplit = normalized.split('\n')
  const meta: Partial<LrcMetadata> = {}
  const bodyLines: string[] = []

  let sawHeader = false
  let inHeaderBlock = true

  for (const rawLine of rawSplit) {
    const trimmed = rawLine.trim()
    const knownMeta = trimmed.match(LRC_KNOWN_META_REGEX)
    if (knownMeta) {
      sawHeader = true
      const key = knownMeta[1].toLowerCase()
      const val = knownMeta[2].trim()
      if (key === 'ti') meta.title = val
      else if (key === 'ar') meta.artist = val
      else if (key === 'al') meta.album = val
      else if (key === 'offset') {
        const parsedOffset = Number.parseInt(val, 10)
        if (Number.isFinite(parsedOffset)) meta.offsetMs = clampOffsetMs(parsedOffset)
      }
      continue
    }

    if (LRC_ANY_META_REGEX.test(trimmed)) {
      sawHeader = true
      continue
    }

    // Consume the single separator blank line right after metadata headers
    if (inHeaderBlock && sawHeader && trimmed === '') {
      inHeaderBlock = false
      continue
    }

    inHeaderBlock = false
    bodyLines.push(rawLine)
  }

  return { meta, bodyLines, sawHeader }
}

export function parseLyricsImport(
  content: string,
  nextId: () => string,
): ParsedLyricsResult {
  const normalized = normalizeLineEndings(content)
  const trimmed = normalized.trim()
  if (!trimmed) {
    return { lines: [], meta: {}, format: 'txt', strippedWordTags: false }
  }

  // 1. Detect SRT or WebVTT by presence of timestamped "-->" cues
  if (SRT_VTT_CUE_ARROW_TEST.test(normalized)) {
    const isVtt = trimmed.startsWith('WEBVTT')
    const blocks = normalized.split(/\n{2,}/)
    const lines: LyricLine[] = []
    let strippedWordTags = false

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

      const textRows = rawLines.slice(arrowIdx + 1)
      if (textRows.length === 0) {
        lines.push({ id: nextId(), timeMs: startMs, text: '' })
        continue
      }

      const cleanedRows: string[] = []
      for (const row of textRows) {
        const res = stripSubtitleMarkup(row)
        if (res.strippedWordTags) strippedWordTags = true
        cleanedRows.push(res.text)
      }

      const nonEmptyRows = cleanedRows.filter((r) => r.length > 0)
      if (nonEmptyRows.length === 0) {
        lines.push({ id: nextId(), timeMs: startMs, text: '' })
      } else {
        // Emit each subtitle line with the same startMs so bilingual cues round-trip cleanly
        for (const text of nonEmptyRows) {
          lines.push({ id: nextId(), timeMs: startMs, text })
        }
      }
    }

    lines.sort((a, b) => (a.timeMs ?? 0) - (b.timeMs ?? 0))
    return { lines, meta: {}, format: isVtt ? 'vtt' : 'srt', strippedWordTags }
  }

  // 2. Detect LRC tags or LRC metadata headers
  const hasLrcTags = LRC_TIME_TAG_TEST.test(normalized)
  const hasLrcMeta = /^\[(ti|ar|al|offset):/im.test(normalized)

  if (hasLrcTags || hasLrcMeta) {
    const { meta, bodyLines } = extractLrcHeadersAndBody(normalized)
    // Trim only leading/trailing empty lines from imported file boundaries
    let startIdx = 0
    while (startIdx < bodyLines.length && bodyLines[startIdx].trim() === '') startIdx++
    let endIdx = bodyLines.length
    while (endIdx > startIdx && bodyLines[endIdx - 1].trim() === '') endIdx--
    const activeBody = bodyLines.slice(startIdx, endIdx)

    const parsedLines: LyricLine[] = []
    let strippedWordTags = false
    let hasMultiTimestampLine = false
    let hasUntimedTextLine = false

    for (const rawLine of activeBody) {
      const trimmedLine = rawLine.trim()
      if (!trimmedLine) {
        parsedLines.push({ id: nextId(), timeMs: null, text: '' })
        continue
      }

      if (LRC_WORD_TAG_TEST.test(trimmedLine)) {
        strippedWordTags = true
      }

      const timestamps: number[] = []
      LRC_TIME_TAG_GLOBAL.lastIndex = 0
      let match: RegExpExecArray | null
      while ((match = LRC_TIME_TAG_GLOBAL.exec(trimmedLine)) !== null) {
        timestamps.push(parseLrcTimeTag(match[1], match[2], match[3]))
      }

      const text = stripLrcTags(trimmedLine)
      if (timestamps.length > 0) {
        if (timestamps.length > 1) hasMultiTimestampLine = true
        for (const t of timestamps) {
          parsedLines.push({ id: nextId(), timeMs: t, text })
        }
      } else {
        hasUntimedTextLine = true
        parsedLines.push({ id: nextId(), timeMs: null, text })
      }
    }

    // Only sort chronologically when a fully-timed compressed LRC has multi-timestamp lines.
    // For partially-synced or normal files, preserve original line order!
    if (hasMultiTimestampLine && !hasUntimedTextLine) {
      const timedOnly = parsedLines
        .filter((l) => l.timeMs !== null)
        .sort((a, b) => (a.timeMs ?? 0) - (b.timeMs ?? 0))
      return { lines: timedOnly, meta, format: 'lrc', strippedWordTags }
    }

    return { lines: parsedLines, meta, format: 'lrc', strippedWordTags }
  }

  // 3. Plain text lyrics
  const rawPlain = normalized.split('\n')
  let startIdx = 0
  while (startIdx < rawPlain.length && rawPlain[startIdx].trim() === '') startIdx++
  let endIdx = rawPlain.length
  while (endIdx > startIdx && rawPlain[endIdx - 1].trim() === '') endIdx--

  const plainLines: LyricLine[] = rawPlain.slice(startIdx, endIdx).map((raw) => ({
    id: nextId(),
    timeMs: null,
    text: raw.trim(),
  }))
  return { lines: plainLines, meta: {}, format: 'txt', strippedWordTags: false }
}

export function applyRawTextPreservingTimestamps(
  rawDraft: string,
  prevLines: LyricLine[],
  nextId: () => string,
): { lines: LyricLine[]; strippedWordTags: boolean } {
  const { bodyLines } = extractLrcHeadersAndBody(rawDraft)
  // Avoid adding a phantom extra empty line if draft merely ends with a trailing newline
  const normalizedBody = [...bodyLines]
  if (
    normalizedBody.length > prevLines.length &&
    normalizedBody[normalizedBody.length - 1]?.trim() === ''
  ) {
    normalizedBody.pop()
  }

  let strippedWordTags = false
  const lines = normalizedBody.map((rawLine, idx) => {
    if (LRC_WORD_TAG_TEST.test(rawLine)) strippedWordTags = true
    return {
      id: prevLines[idx]?.id ?? nextId(),
      timeMs: prevLines[idx]?.timeMs ?? null,
      text: stripLrcTags(rawLine),
    }
  })

  return { lines, strippedWordTags }
}

/* ============================================================================
   MULTI-FORMAT SERIALIZERS & BILINGUAL CUE GROUPING
   ============================================================================ */

export function serializeLrc(lines: LyricLine[], meta: LrcMetadata): string {
  const out: string[] = []
  if (meta.title.trim()) out.push(`[ti:${meta.title.trim()}]`)
  if (meta.artist.trim()) out.push(`[ar:${meta.artist.trim()}]`)
  if (meta.album.trim()) out.push(`[al:${meta.album.trim()}]`)
  if (meta.offsetMs !== 0 && Number.isFinite(meta.offsetMs)) {
    const rounded = clampOffsetMs(meta.offsetMs)
    const sign = rounded > 0 ? '+' : ''
    out.push(`[offset:${sign}${rounded}]`)
  }
  if (out.length > 0 && lines.length > 0) out.push('')

  for (const line of lines) {
    if (line.timeMs !== null) {
      out.push(`[${formatLrcTimestamp(line.timeMs)}]${line.text}`)
    } else {
      // Preserve untimed lines (including empty lines) for faithful Raw Editor round-trips
      out.push(line.text)
    }
  }
  return out.join('\n')
}

export function getTimedCuesForExport(
  lines: LyricLine[],
  durationSec: number,
  offsetMs: number,
): TimedCue[] {
  const safeOffset = Number.isFinite(offsetMs) ? offsetMs : 0
  const timed = lines
    .filter((l): l is LyricLine & { timeMs: number } => l.timeMs !== null)
    .map((l) => ({
      timeMs: clampTimestampMs(l.timeMs - safeOffset),
      text: l.text,
    }))
    .sort((a, b) => a.timeMs - b.timeMs)

  if (timed.length === 0) return []

  // Group simultaneous cues (within BILINGUAL_TOLERANCE_MS) into multi-line bilingual cues
  const groups: Array<{ startMs: number; texts: string[] }> = []
  for (const item of timed) {
    const lastGroup = groups[groups.length - 1]
    if (lastGroup && item.timeMs - lastGroup.startMs <= BILINGUAL_TOLERANCE_MS) {
      lastGroup.texts.push(item.text)
    } else {
      groups.push({ startMs: item.timeMs, texts: [item.text] })
    }
  }

  const trackEndMs =
    Number.isFinite(durationSec) && durationSec > 0 ? clampTimestampMs(durationSec * 1000) : 0

  return groups.map((group, idx) => {
    const next = groups[idx + 1]
    let endMs: number
    if (next) {
      const gap = next.startMs - group.startMs
      endMs = gap > 120 ? next.startMs - 60 : Math.max(group.startMs + 50, next.startMs)
      endMs = Math.min(next.startMs, endMs)
    } else if (trackEndMs > group.startMs + 400) {
      endMs = Math.min(trackEndMs, group.startMs + 4500)
    } else {
      endMs = group.startMs + 3500
    }

    const nonEmptyTexts = group.texts.map((t) => t.trim()).filter((t) => t.length > 0)
    const text = nonEmptyTexts.length > 0 ? nonEmptyTexts.join('\n') : '♪'

    return {
      startMs: group.startMs,
      endMs: clampTimestampMs(Math.max(group.startMs + 50, endMs)),
      text,
    }
  })
}

export function serializeSrt(lines: LyricLine[], durationSec: number, offsetMs: number): string {
  const cues = getTimedCuesForExport(lines, durationSec, offsetMs)
  return cues
    .map(
      (cue, idx) =>
        `${idx + 1}\n${formatSrtTime(cue.startMs, ',')} --> ${formatSrtTime(cue.endMs, ',')}\n${cue.text}`,
    )
    .join('\n\n')
}

export function serializeVtt(lines: LyricLine[], durationSec: number, offsetMs: number): string {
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

export function serializePlainText(lines: LyricLine[]): string {
  return lines.map((l) => l.text).join('\n')
}

/* ============================================================================
   BATCH OPERATIONS & KARAOKE LOOKUP
   ============================================================================ */

export function shiftLineTimes(
  lines: LyricLine[],
  deltaMs: number,
  fromIndex = 0,
): LyricLine[] {
  if (!Number.isFinite(deltaMs) || deltaMs === 0) return lines
  const start = Math.max(0, Math.floor(fromIndex))
  return lines.map((l, idx) =>
    idx >= start && l.timeMs !== null
      ? { ...l, timeMs: clampTimestampMs(l.timeMs + deltaMs) }
      : l,
  )
}

export function sortLinesChronologically(lines: LyricLine[]): LyricLine[] {
  const timed = lines
    .filter((l) => l.timeMs !== null)
    .sort((a, b) => (a.timeMs ?? 0) - (b.timeMs ?? 0))
  const untimed = lines.filter((l) => l.timeMs === null)
  return [...timed, ...untimed]
}

export function removeEmptyLyricLines(lines: LyricLine[]): LyricLine[] {
  return lines.filter((l) => l.text.trim().length > 0)
}

export function clearAllLineTimestamps(lines: LyricLine[]): LyricLine[] {
  return lines.map((l) => ({ ...l, timeMs: null }))
}

export function getSortedTimedLines(
  lines: LyricLine[],
): Array<LyricLine & { timeMs: number }> {
  return lines
    .filter((l): l is LyricLine & { timeMs: number } => l.timeMs !== null)
    .slice()
    .sort((a, b) => a.timeMs - b.timeMs)
}

export function findActiveKaraokeState(
  sortedTimedLines: Array<LyricLine & { timeMs: number }>,
  effectivePlayMs: number,
  effectiveDurationSec: number,
): KaraokeState {
  if (sortedTimedLines.length === 0) {
    return {
      activeIndices: [],
      activeIds: new Set(),
      firstActiveIndex: -1,
      lastActiveIndex: -1,
      progress: 0,
    }
  }

  let anchorIdx = -1
  for (let i = 0; i < sortedTimedLines.length; i++) {
    if (sortedTimedLines[i].timeMs <= effectivePlayMs + 20) {
      anchorIdx = i
    } else {
      break
    }
  }

  if (anchorIdx < 0) {
    return {
      activeIndices: [],
      activeIds: new Set(),
      firstActiveIndex: -1,
      lastActiveIndex: -1,
      progress: 0,
    }
  }

  const anchorTimeMs = sortedTimedLines[anchorIdx].timeMs
  let firstActiveIndex = anchorIdx
  while (
    firstActiveIndex > 0 &&
    Math.abs(anchorTimeMs - sortedTimedLines[firstActiveIndex - 1].timeMs) <=
      BILINGUAL_TOLERANCE_MS
  ) {
    firstActiveIndex -= 1
  }

  let lastActiveIndex = anchorIdx
  while (
    lastActiveIndex < sortedTimedLines.length - 1 &&
    Math.abs(sortedTimedLines[lastActiveIndex + 1].timeMs - sortedTimedLines[firstActiveIndex].timeMs) <=
      BILINGUAL_TOLERANCE_MS
  ) {
    lastActiveIndex += 1
  }

  const activeIndices: number[] = []
  const activeIds = new Set<string>()
  for (let i = firstActiveIndex; i <= lastActiveIndex; i++) {
    activeIndices.push(i)
    activeIds.add(sortedTimedLines[i].id)
  }

  const startMs = sortedTimedLines[firstActiveIndex].timeMs
  const next = sortedTimedLines[lastActiveIndex + 1]
  const endMs = next
    ? Math.max(startMs + 200, next.timeMs)
    : Math.max(startMs + 2500, effectiveDurationSec * 1000)
  const ratio = (effectivePlayMs - startMs) / Math.max(1, endMs - startMs)
  const progress = Math.max(0, Math.min(1, ratio))

  return {
    activeIndices,
    activeIds,
    firstActiveIndex,
    lastActiveIndex,
    progress,
  }
}

/* ============================================================================
   FILENAME & FILE-TYPE HELPERS
   ============================================================================ */

export function stripFileExtension(filename: string): string {
  return filename.replace(/\.[^.]+$/, '')
}

export function sanitizeExportBasename(rawName: string, fallback = 'lyrics-synced'): string {
  const cleaned = rawName
    .trim()
    .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '')
    .replace(/\s+/g, ' ')
    .replace(/[. ]+$/g, '')
  const bounded = Array.from(cleaned).slice(0, 80).join('').trim()
  return bounded || fallback
}

export function isLyricsFilename(filename: string): boolean {
  return /\.(?:lrc|srt|vtt|txt)$/i.test(filename.trim())
}
