import {
  AlertTriangle,
  ArrowRight,
  Clock,
  Download,
  FileText,
  RefreshCw,
  Scissors,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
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
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type SubtitleFormat = 'srt' | 'vtt' | 'ass' | 'sbv' | 'lrc' | 'txt'
type DetectedFormat = SubtitleFormat | 'unknown'

interface SubtitleCue {
  id: number
  startMs: number
  endMs: number
  text: string
  style?: string
}

const SAMPLE_SRT = `1
00:00:01,200 --> 00:00:04,500
<i>Welcome to PaneTool</i> — local subtitle converter & sync studio.
欢迎使用 PaneTool 本地字幕转换与时间轴校准工坊。

2
00:00:04,800 --> 00:00:08,350
Shift timestamps by milliseconds or stretch between 23.976 and 25 fps.
支持毫秒级时间轴整体平移，以及 23.976 / 25 / 29.97 帧率同步缩放。

3
00:00:08,100 --> 00:00:11,900
{\\an8}Overlapping cues and HTML/ASS tags can be cleaned with one click!
重叠的时间轴与 HTML/ASS 样式标签都能一键清理修复！

4
00:00:12,400 --> 00:00:16,000
Export cleanly to SRT, WebVTT, ASS, SBV, LRC, or plain transcript.
一键导出为 SRT、WebVTT、ASS、SBV、LRC 或纯文稿。`

function clampMs(ms: number): number {
  return Math.max(0, Math.round(ms))
}

function parseTimestampToMs(raw: string): number {
  const s = raw.trim().replace(',', '.')
  const parts = s.split(':')
  if (parts.length === 3) {
    const h = Number(parts[0]) || 0
    const m = Number(parts[1]) || 0
    const sec = Number(parts[2]) || 0
    return clampMs((h * 3600 + m * 60 + sec) * 1000)
  }
  if (parts.length === 2) {
    const m = Number(parts[0]) || 0
    const sec = Number(parts[1]) || 0
    return clampMs((m * 60 + sec) * 1000)
  }
  return 0
}

function formatMsSrt(ms: number, sep: ',' | '.' = ','): string {
  const safe = clampMs(ms)
  const h = Math.floor(safe / 3600000)
  const m = Math.floor((safe % 3600000) / 60000)
  const s = Math.floor((safe % 60000) / 1000)
  const rem = safe % 1000
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}${sep}${String(rem).padStart(3, '0')}`
}

function formatMsAss(ms: number): string {
  const safe = clampMs(ms)
  const h = Math.floor(safe / 3600000)
  const m = Math.floor((safe % 3600000) / 60000)
  const s = Math.floor((safe % 60000) / 1000)
  const cs = Math.floor((safe % 1000) / 10)
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`
}

function formatMsSbv(ms: number): string {
  const safe = clampMs(ms)
  const h = Math.floor(safe / 3600000)
  const m = Math.floor((safe % 3600000) / 60000)
  const s = Math.floor((safe % 60000) / 1000)
  const rem = safe % 1000
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(rem).padStart(3, '0')}`
}

function formatMsLrc(ms: number): string {
  const safe = clampMs(ms)
  const m = Math.floor(safe / 60000)
  const s = Math.floor((safe % 60000) / 1000)
  const cs = Math.floor((safe % 1000) / 10)
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`
}

function detectFormat(input: string): DetectedFormat {
  const trimmed = input.replace(/^\uFEFF/, '').trim()
  if (!trimmed) return 'unknown'
  if (/^WEBVTT\b/i.test(trimmed)) return 'vtt'
  if (/^\[Script Info\]/im.test(trimmed) || /^Dialogue:\s*/im.test(trimmed)) return 'ass'
  if (/^\[\d+:\d{2}(?:[.:]\d{1,3})?\]/m.test(trimmed)) return 'lrc'
  if (/^\d{1,2}:\d{2}:\d{2}\.\d{3},\d{1,2}:\d{2}:\d{2}\.\d{3}/m.test(trimmed)) return 'sbv'
  if (/\d{1,2}:\d{2}:\d{2}[,.]\d{3}\s*-->\s*\d{1,2}:\d{2}:\d{2}[,.]\d{3}/.test(trimmed)) {
    return trimmed.includes(',') ? 'srt' : 'vtt'
  }
  if (/\d{2}:\d{2}\.\d{3}\s*-->\s*\d{2}:\d{2}\.\d{3}/.test(trimmed)) return 'vtt'
  return 'unknown'
}

function parseSubtitles(input: string): { format: DetectedFormat; cues: SubtitleCue[] } {
  const normalized = input.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n')
  const format = detectFormat(normalized)
  const cues: SubtitleCue[] = []

  if (format === 'ass') {
    const lines = normalized.split('\n')
    let idx = 1
    for (const line of lines) {
      if (!line.startsWith('Dialogue:')) continue
      const body = line.slice('Dialogue:'.length).trim()
      const parts = body.split(',')
      if (parts.length < 10) continue
      const startMs = parseTimestampToMs(parts[1])
      const endMs = parseTimestampToMs(parts[2])
      const style = parts[3]?.trim()
      const rawText = parts.slice(9).join(',').replace(/\\N/g, '\n').replace(/\\n/g, '\n')
      cues.push({ id: idx++, startMs, endMs: Math.max(endMs, startMs + 100), text: rawText, style })
    }
    return { format, cues }
  }

  if (format === 'lrc') {
    const rawItems: Array<{ startMs: number; text: string }> = []
    const tagRe = /\[(\d+):(\d{2})(?:[.:](\d{1,3}))?\]/g
    for (const line of normalized.split('\n')) {
      const matches = [...line.matchAll(tagRe)]
      if (matches.length === 0) continue
      const text = line.replace(tagRe, '').trim()
      if (!text) continue
      for (const m of matches) {
        const min = Number(m[1]) || 0
        const sec = Number(m[2]) || 0
        const frac = m[3] ? Number(m[3].padEnd(3, '0')) : 0
        const startMs = clampMs((min * 60 + sec) * 1000 + frac)
        rawItems.push({ startMs, text })
      }
    }
    rawItems.sort((a, b) => a.startMs - b.startMs)
    for (let i = 0; i < rawItems.length; i++) {
      const cur = rawItems[i]
      const nextStart = rawItems[i + 1]?.startMs
      const endMs =
        nextStart !== undefined && nextStart > cur.startMs
          ? Math.min(nextStart, cur.startMs + 5000)
          : cur.startMs + 3000
      cues.push({ id: i + 1, startMs: cur.startMs, endMs, text: cur.text })
    }
    return { format, cues }
  }

  if (format === 'sbv') {
    const blocks = normalized.split(/\n{2,}/)
    let idx = 1
    for (const block of blocks) {
      const lines = block.trim().split('\n')
      if (lines.length < 2) continue
      const m = lines[0].match(/^(\d{1,2}:\d{2}:\d{2}\.\d{3})\s*,\s*(\d{1,2}:\d{2}:\d{2}\.\d{3})/)
      if (!m) continue
      cues.push({
        id: idx++,
        startMs: parseTimestampToMs(m[1]),
        endMs: parseTimestampToMs(m[2]),
        text: lines.slice(1).join('\n'),
      })
    }
    return { format, cues }
  }

  // SRT or WebVTT
  const blocks = normalized.split(/\n{2,}/)
  let idx = 1
  for (const block of blocks) {
    const lines = block
      .trim()
      .split('\n')
      .map((l) => l.trimEnd())
    if (lines.length === 0) continue
    if (/^WEBVTT\b|^NOTE\b|^STYLE\b|^REGION\b/i.test(lines[0])) continue

    const timeIdx = lines.findIndex((l) => l.includes('-->'))
    if (timeIdx === -1) continue
    const timeLine = lines[timeIdx]
    const m = timeLine.match(
      /((?:\d{1,2}:)?\d{2}:\d{2}[,.]\d{3})\s*-->\s*((?:\d{1,2}:)?\d{2}:\d{2}[,.]\d{3})/,
    )
    if (!m) continue
    const text = lines.slice(timeIdx + 1).join('\n').trim()
    cues.push({
      id: idx++,
      startMs: parseTimestampToMs(m[1]),
      endMs: parseTimestampToMs(m[2]),
      text,
    })
  }
  return { format, cues }
}

function cleanCueText(
  text: string,
  opts: {
    stripTags: boolean
    bilingualMode: 'all' | 'line1' | 'line2'
    collapseSpaces: boolean
  },
): string {
  let out = text
  if (opts.stripTags) {
    out = out
      .replace(/\{\\[^}]*\}/g, '')
      .replace(/<\/?[a-zA-Z][^>]*>/g, '')
  }
  let lines = out.split('\n').map((l) => (opts.collapseSpaces ? l.replace(/[ \t]+/g, ' ').trim() : l.trimEnd()))
  lines = lines.filter((l) => l.length > 0)
  if (opts.bilingualMode === 'line1' && lines.length > 1) {
    lines = [lines[0]]
  } else if (opts.bilingualMode === 'line2' && lines.length > 1) {
    lines = [lines[lines.length - 1]]
  }
  return lines.join('\n')
}

function serializeSubtitles(cues: SubtitleCue[], target: SubtitleFormat): string {
  if (cues.length === 0) return ''
  if (target === 'srt') {
    return cues
      .map((c, i) => `${i + 1}\n${formatMsSrt(c.startMs, ',')} --> ${formatMsSrt(c.endMs, ',')}\n${c.text}`)
      .join('\n\n')
  }
  if (target === 'vtt') {
    const body = cues
      .map((c, i) => `${i + 1}\n${formatMsSrt(c.startMs, '.')} --> ${formatMsSrt(c.endMs, '.')}\n${c.text}`)
      .join('\n\n')
    return `WEBVTT\n\n${body}`
  }
  if (target === 'sbv') {
    return cues
      .map((c) => `${formatMsSbv(c.startMs)},${formatMsSbv(c.endMs)}\n${c.text}`)
      .join('\n\n')
  }
  if (target === 'lrc') {
    return cues
      .map((c) => `[${formatMsLrc(c.startMs)}]${c.text.replace(/\n+/g, ' / ')}`)
      .join('\n')
  }
  if (target === 'txt') {
    return cues.map((c) => c.text).join('\n')
  }
  // ASS
  const header = `[Script Info]
ScriptType: v4.00+
PlayResX: 1920
PlayResY: 1080
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,Arial,52,&H00FFFFFF,&H000000FF,&H00000000,&H64000000,0,0,0,0,100,100,0,0,1,2,1,2,20,20,36,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text`
  const rows = cues.map(
    (c) =>
      `Dialogue: 0,${formatMsAss(c.startMs)},${formatMsAss(c.endMs)},${c.style || 'Default'},,0,0,0,,${c.text.replace(/\n/g, '\\N')}`,
  )
  return `${header}\n${rows.join('\n')}`
}

const FPS_PRESETS = [
  { id: 'none', label: '1.000× (No FPS scale)', ratio: 1 },
  { id: '23976-25', label: '23.976 → 25 fps (PAL speedup)', ratio: 23.976 / 25 },
  { id: '25-23976', label: '25 → 23.976 fps (NTSC slowdown)', ratio: 25 / 23.976 },
  { id: '23976-24', label: '23.976 → 24 fps (True 24p)', ratio: 23.976 / 24 },
  { id: '24-23976', label: '24 → 23.976 fps', ratio: 24 / 23.976 },
  { id: '25-2997', label: '25 → 29.97 fps', ratio: 25 / 29.97 },
  { id: '2997-25', label: '29.97 → 25 fps', ratio: 29.97 / 25 },
]

const COPY: Record<
  LocaleId,
  {
    inputTitle: string
    uploadBtn: string
    sampleBtn: string
    clearBtn: string
    detectedLabel: string
    syncTitle: string
    shiftMsLabel: string
    fpsPresetLabel: string
    targetFormatLabel: string
    bilingualLabel: string
    biAll: string
    biLine1: string
    biLine2: string
    stripTags: string
    fixOverlaps: string
    mergeShort: string
    minDurationLabel: string
    outputTitle: string
    downloadBtn: string
    timelineTitle: string
    statCues: string
    statDuration: string
    statOverlaps: string
    statFormat: string
    noCuesHint: string
    overlapBadge: string
    colIndex: string
    colTime: string
    colDur: string
    colText: string
    editHint: string
    resetEdits: string
  }
> = {
  en: {
    inputTitle: 'Subtitle Source (SRT / WebVTT / ASS / SBV / LRC)',
    uploadBtn: 'Load File',
    sampleBtn: 'Load Sample',
    clearBtn: 'Clear',
    detectedLabel: 'Detected',
    syncTitle: 'Time Shift, FPS Sync & Cleanup',
    shiftMsLabel: 'Time Shift (ms)',
    fpsPresetLabel: 'Frame Rate Conversion',
    targetFormatLabel: 'Export Format',
    bilingualLabel: 'Bilingual Lines',
    biAll: 'Keep All Lines',
    biLine1: 'First Line Only',
    biLine2: 'Last Line Only',
    stripTags: 'Strip HTML / ASS style tags',
    fixOverlaps: 'Auto-fix overlapping timestamps',
    mergeShort: 'Enforce minimum cue duration',
    minDurationLabel: 'Min duration (ms)',
    outputTitle: 'Converted Subtitle Output',
    downloadBtn: 'Download',
    timelineTitle: 'Cue Timeline Inspector & Quick Editor',
    statCues: 'Total Cues',
    statDuration: 'Span',
    statOverlaps: 'Overlaps Found',
    statFormat: 'Conversion',
    noCuesHint: 'Paste subtitle content or upload an .srt / .vtt / .ass / .lrc / .sbv file.',
    overlapBadge: 'Overlap',
    colIndex: '#',
    colTime: 'Time Range',
    colDur: 'Dur',
    colText: 'Text',
    editHint: 'Inline text edits apply directly to the exported output.',
    resetEdits: 'Reset Inline Edits',
  },
  'zh-CN': {
    inputTitle: '字幕源文（支持 SRT / WebVTT / ASS / SBV / LRC）',
    uploadBtn: '导入文件',
    sampleBtn: '加载示例',
    clearBtn: '清空',
    detectedLabel: '识别格式',
    syncTitle: '时间轴平移、帧率同步与清洗',
    shiftMsLabel: '时间轴整体偏移（毫秒 ms）',
    fpsPresetLabel: '帧率比例拉伸（FPS 同步）',
    targetFormatLabel: '导出目标格式',
    bilingualLabel: '双语字幕行处理',
    biAll: '保留全部行',
    biLine1: '仅保留第一行',
    biLine2: '仅保留最后一行',
    stripTags: '清除 HTML / ASS 特效样式标签',
    fixOverlaps: '自动修复重叠时间轴',
    mergeShort: '限制最短单条显示时长',
    minDurationLabel: '最短时长（ms）',
    outputTitle: '转换后字幕输出',
    downloadBtn: '下载文件',
    timelineTitle: '时间轴明细检查与快捷编辑',
    statCues: '字幕条数',
    statDuration: '总时长',
    statOverlaps: '原始重叠数',
    statFormat: '格式转换',
    noCuesHint: '请粘贴字幕内容，或点击「导入文件」载入 .srt / .vtt / .ass / .lrc / .sbv 文件。',
    overlapBadge: '重叠',
    colIndex: '序号',
    colTime: '起止时间',
    colDur: '时长',
    colText: '字幕内容',
    editHint: '下方可直接微调单条文案，导出结果实时同步。',
    resetEdits: '重置行内修改',
  },
  ja: {
    inputTitle: '字幕ソース（SRT / WebVTT / ASS / SBV / LRC 対応）',
    uploadBtn: 'ファイル読込',
    sampleBtn: 'サンプル読込',
    clearBtn: 'クリア',
    detectedLabel: '自動判定',
    syncTitle: '時間軸シフト・FPS同期・クリーニング',
    shiftMsLabel: '時間オフセット（ミリ秒 ms）',
    fpsPresetLabel: 'フレームレート伸縮（FPS変換）',
    targetFormatLabel: '出力フォーマット',
    bilingualLabel: '2言語字幕の行抽出',
    biAll: '全行を保持',
    biLine1: '1行目のみ',
    biLine2: '最終行のみ',
    stripTags: 'HTML / ASS スタイルタグを除去',
    fixOverlaps: '重複タイムスタンプを自動修復',
    mergeShort: '最小表示時間を保証',
    minDurationLabel: '最小表示時間（ms）',
    outputTitle: '変換済み字幕出力',
    downloadBtn: 'ダウンロード',
    timelineTitle: 'キュー一覧・インライン編集',
    statCues: '字幕数',
    statDuration: '総尺',
    statOverlaps: '重複検出',
    statFormat: '変換方向',
    noCuesHint: '字幕テキストを貼り付けるか .srt / .vtt / .ass / .lrc / .sbv を読み込んでください。',
    overlapBadge: '重複',
    colIndex: '#',
    colTime: '開始 → 終了',
    colDur: '尺',
    colText: 'テキスト',
    editHint: '各行のテキストを直接編集すると出力に即反映されます。',
    resetEdits: '編集をリセット',
  },
}

export function SubtitleConverterSyncTool() {
  const copy = useLocalizedCopy(COPY)
  const fileRef = useRef<HTMLInputElement>(null)

  const [source, setSource] = useState('')
  const [fileName, setFileName] = useState('subtitle')
  const [targetFormat, setTargetFormat] = useState<SubtitleFormat>('vtt')
  const [shiftMs, setShiftMs] = useState(0)
  const [fpsId, setFpsId] = useState('none')
  const [stripTags, setStripTags] = useState(true)
  const [fixOverlaps, setFixOverlaps] = useState(true)
  const [enforceMinDur, setEnforceMinDur] = useState(false)
  const [minDurationMs, setMinDurationMs] = useState(800)
  const [bilingualMode, setBilingualMode] = useState<'all' | 'line1' | 'line2'>('all')
  const [inlineEdits, setInlineEdits] = useState<Record<number, string>>({})

  const parsed = useMemo(() => parseSubtitles(source), [source])

  const rawOverlapCount = useMemo(() => {
    let count = 0
    for (let i = 1; i < parsed.cues.length; i++) {
      if (parsed.cues[i].startMs < parsed.cues[i - 1].endMs) count++
    }
    return count
  }, [parsed.cues])

  const fpsRatio = useMemo(
    () => FPS_PRESETS.find((p) => p.id === fpsId)?.ratio ?? 1,
    [fpsId],
  )

  const processed = useMemo(() => {
    const items: Array<SubtitleCue & { hadOverlap: boolean }> = []
    for (let i = 0; i < parsed.cues.length; i++) {
      const c = parsed.cues[i]
      const startMs = clampMs(c.startMs * fpsRatio + shiftMs)
      let endMs = clampMs(c.endMs * fpsRatio + shiftMs)
      if (enforceMinDur && endMs - startMs < minDurationMs) {
        endMs = startMs + minDurationMs
      }
      if (endMs <= startMs) endMs = startMs + 200
      const hasInlineEdit = inlineEdits[c.id] !== undefined
      const baseText = hasInlineEdit ? inlineEdits[c.id] : c.text
      const text = cleanCueText(baseText, {
        stripTags,
        bilingualMode,
        collapseSpaces: true,
      })
      if (!text && !hasInlineEdit) continue
      items.push({ id: c.id, startMs, endMs, text, style: c.style, hadOverlap: false })
    }

    const minOverlapDur = enforceMinDur ? Math.max(100, minDurationMs) : 100
    for (let i = 1; i < items.length; i++) {
      if (items[i].startMs < items[i - 1].endMs) {
        items[i].hadOverlap = true
        if (fixOverlaps) {
          const trimmedPrevEnd = items[i].startMs - 10
          const minPrevEnd = Math.min(items[i - 1].endMs, items[i - 1].startMs + 100)
          if (trimmedPrevEnd >= minPrevEnd) {
            items[i - 1].endMs = trimmedPrevEnd
          } else {
            items[i - 1].endMs = minPrevEnd
            items[i].startMs = items[i - 1].endMs + 10
            if (items[i].endMs < items[i].startMs + minOverlapDur) {
              items[i].endMs = items[i].startMs + minOverlapDur
            }
          }
        }
      }
    }
    return items
  }, [parsed.cues, fpsRatio, shiftMs, enforceMinDur, minDurationMs, inlineEdits, stripTags, bilingualMode, fixOverlaps])

  const exportCues = useMemo(
    () => processed.filter((c) => c.text.length > 0),
    [processed],
  )

  const output = useMemo(
    () => serializeSubtitles(exportCues, targetFormat),
    [exportCues, targetFormat],
  )

  const totalSpanLabel = useMemo(() => {
    if (exportCues.length === 0) return '00:00:00'
    const end = exportCues[exportCues.length - 1].endMs
    return formatMsSrt(end, '.').slice(0, 8)
  }, [exportCues])

  const handleUpload = (file: File) => {
    const base = file.name.replace(/\.[^.]+$/, '') || 'subtitle'
    setFileName(base)
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setSource(reader.result)
        setInlineEdits({})
      }
    }
    reader.readAsText(file)
  }

  const handleDownload = () => {
    if (!output) return
    const mimeMap: Record<SubtitleFormat, string> = {
      srt: 'application/x-subrip;charset=utf-8',
      vtt: 'text/vtt;charset=utf-8',
      ass: 'text/plain;charset=utf-8',
      sbv: 'text/plain;charset=utf-8',
      lrc: 'text/plain;charset=utf-8',
      txt: 'text/plain;charset=utf-8',
    }
    const blob = new Blob([output], { type: mimeMap[targetFormat] })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${fileName}.${targetFormat}`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label={copy.statCues} value={exportCues.length} />
        <StatTile label={copy.statDuration} value={totalSpanLabel} />
        <StatTile
          label={copy.statOverlaps}
          value={rawOverlapCount}
          sub={rawOverlapCount > 0 && fixOverlaps ? 'Fixed' : undefined}
        />
        <StatTile
          label={copy.statFormat}
          value={`${source.trim() ? parsed.format.toUpperCase() : '—'} → ${targetFormat.toUpperCase()}`}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ToolPanel
          title={copy.inputTitle}
          actions={
            <div className="flex flex-wrap items-center gap-1.5">
              <ToolBadge
                tone={!source.trim() ? 'neutral' : parsed.format === 'unknown' ? 'danger' : 'accent'}
              >
                {copy.detectedLabel}: {source.trim() ? parsed.format.toUpperCase() : '—'}
              </ToolBadge>
              <input
                ref={fileRef}
                type="file"
                accept=".srt,.vtt,.ass,.ssa,.sbv,.lrc,.txt"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (f) handleUpload(f)
                  e.target.value = ''
                }}
              />
              <ToolButton size="sm" variant="secondary" onClick={() => fileRef.current?.click()}>
                <Upload className="h-3.5 w-3.5" />
                {copy.uploadBtn}
              </ToolButton>
              <ToolButton
                size="sm"
                variant="ghost"
                onClick={() => {
                  setSource(SAMPLE_SRT)
                  setInlineEdits({})
                  setShiftMs(0)
                  setFpsId('none')
                }}
              >
                <Sparkles className="h-3.5 w-3.5" />
                {copy.sampleBtn}
              </ToolButton>
              <ToolButton
                size="sm"
                variant="ghost"
                onClick={() => {
                  setSource('')
                  setInlineEdits({})
                }}
              >
                <Trash2 className="h-3.5 w-3.5" />
                {copy.clearBtn}
              </ToolButton>
            </div>
          }
        >
          <ToolTextarea
            rows={12}
            value={source}
            onChange={(e) => {
              setSource(e.target.value)
              setInlineEdits({})
            }}
            placeholder={SAMPLE_SRT}
            className="w-full pt-mono text-xs leading-relaxed"
          />
        </ToolPanel>

        <ToolPanel
          title={copy.outputTitle}
          actions={
            <div className="flex items-center gap-1.5">
              <CopyButton value={output} />
              <ToolButton size="sm" variant="primary" onClick={handleDownload} disabled={!output}>
                <Download className="h-3.5 w-3.5" />
                {copy.downloadBtn} (.{targetFormat})
              </ToolButton>
            </div>
          }
        >
          <CodeOutput
            value={output}
            placeholder={copy.noCuesHint}
            copyable={false}
            className="max-h-[290px] min-h-[260px] overflow-auto break-normal"
          />
        </ToolPanel>
      </div>

      <ToolPanel title={copy.syncTitle}>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <ToolField
            label={copy.shiftMsLabel}
            hint={`${shiftMs >= 0 ? '+' : ''}${(shiftMs / 1000).toFixed(3)}s`}
          >
            <div className="flex items-center gap-1.5">
              <ToolInput
                type="number"
                step={100}
                value={shiftMs}
                onChange={(e) => setShiftMs(Number(e.target.value) || 0)}
                className="w-full pt-mono"
              />
            </div>
            <div className="mt-1.5 flex flex-wrap gap-1">
              {[-2000, -500, -100, 100, 500, 2000].map((delta) => (
                <ToolButton
                  key={delta}
                  size="sm"
                  variant="ghost"
                  onClick={() => setShiftMs((v) => v + delta)}
                >
                  {delta > 0 ? `+${delta}` : delta}ms
                </ToolButton>
              ))}
              {shiftMs !== 0 && (
                <ToolButton size="sm" variant="ghost" onClick={() => setShiftMs(0)}>
                  <RefreshCw className="h-3 w-3" />
                </ToolButton>
              )}
            </div>
          </ToolField>

          <ToolField label={copy.fpsPresetLabel}>
            <ToolSelect value={fpsId} onChange={(e) => setFpsId(e.target.value)} className="w-full">
              {FPS_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </ToolSelect>
          </ToolField>

          <ToolField label={copy.targetFormatLabel}>
            <ToolSelect
              value={targetFormat}
              onChange={(e) => setTargetFormat(e.target.value as SubtitleFormat)}
              className="w-full"
            >
              <option value="srt">SRT (SubRip .srt)</option>
              <option value="vtt">WebVTT (.vtt)</option>
              <option value="ass">ASS / SSA (.ass)</option>
              <option value="sbv">YouTube SBV (.sbv)</option>
              <option value="lrc">LRC Lyrics (.lrc)</option>
              <option value="txt">Plain Text Transcript (.txt)</option>
            </ToolSelect>
          </ToolField>

          <ToolField label={copy.bilingualLabel}>
            <ToolSelect
              value={bilingualMode}
              onChange={(e) => setBilingualMode(e.target.value as 'all' | 'line1' | 'line2')}
              className="w-full"
            >
              <option value="all">{copy.biAll}</option>
              <option value="line1">{copy.biLine1}</option>
              <option value="line2">{copy.biLine2}</option>
            </ToolSelect>
          </ToolField>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-[var(--pt-border-subtle)] pt-3.5">
          <ToolToggle checked={stripTags} onChange={setStripTags} label={copy.stripTags} />
          <ToolToggle checked={fixOverlaps} onChange={setFixOverlaps} label={copy.fixOverlaps} />
          <ToolToggle checked={enforceMinDur} onChange={setEnforceMinDur} label={copy.mergeShort} />
          {enforceMinDur && (
            <div className="flex items-center gap-2">
              <span className="pt-label">{copy.minDurationLabel}</span>
              <ToolInput
                type="number"
                min={200}
                max={10000}
                step={100}
                value={minDurationMs}
                onChange={(e) => setMinDurationMs(Math.max(100, Number(e.target.value) || 800))}
                className="w-24 pt-mono text-xs"
              />
            </div>
          )}
        </div>
      </ToolPanel>

      <ToolPanel
        title={copy.timelineTitle}
        eyebrow={copy.editHint}
        actions={
          Object.keys(inlineEdits).length > 0 ? (
            <ToolButton size="sm" variant="ghost" onClick={() => setInlineEdits({})}>
              <Scissors className="h-3.5 w-3.5" />
              {copy.resetEdits}
            </ToolButton>
          ) : undefined
        }
      >
        {processed.length === 0 ? (
          <div className="flex items-center justify-center gap-2 py-8 text-xs text-[var(--pt-ink-muted)]">
            <FileText className="h-4 w-4" />
            <span>{copy.noCuesHint}</span>
          </div>
        ) : (
          <div className="max-h-[420px] overflow-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--pt-border)] text-[var(--pt-ink-muted)]">
                  <th className="w-12 py-2 pr-2 pt-mono">{copy.colIndex}</th>
                  <th className="w-56 py-2 pr-3 pt-mono">{copy.colTime}</th>
                  <th className="w-20 py-2 pr-3 pt-mono">{copy.colDur}</th>
                  <th className="py-2">{copy.colText}</th>
                </tr>
              </thead>
              <tbody>
                {processed.slice(0, 200).map((cue, idx) => {
                  const durSec = ((cue.endMs - cue.startMs) / 1000).toFixed(2)
                  const editorValue = inlineEdits[cue.id] !== undefined ? inlineEdits[cue.id] : cue.text
                  return (
                    <tr
                      key={cue.id}
                      className="border-b border-[var(--pt-border-subtle)] align-top hover:bg-[var(--pt-surface-alt)]"
                    >
                      <td className="py-2 pr-2 pt-mono text-[var(--pt-ink-muted)]">{idx + 1}</td>
                      <td className="py-2 pr-3 pt-mono whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <Clock className="h-3 w-3 text-[var(--pt-ink-muted)]" />
                          <span>{formatMsSrt(cue.startMs, '.')}</span>
                          <ArrowRight className="h-3 w-3 text-[var(--pt-ink-muted)]" />
                          <span>{formatMsSrt(cue.endMs, '.')}</span>
                        </div>
                        {cue.hadOverlap && (
                          <div className="mt-1">
                            <ToolBadge tone={fixOverlaps ? 'success' : 'danger'}>
                              <AlertTriangle className="h-3 w-3" />
                              {copy.overlapBadge}
                            </ToolBadge>
                          </div>
                        )}
                      </td>
                      <td className="py-2 pr-3 pt-mono text-[var(--pt-ink-muted)]">{durSec}s</td>
                      <td className="py-1.5">
                        <textarea
                          rows={Math.max(1, editorValue.split('\n').length)}
                          value={editorValue}
                          onChange={(e) =>
                            setInlineEdits((prev) => ({ ...prev, [cue.id]: e.target.value }))
                          }
                          className="pt-textarea w-full resize-none px-2 py-1 text-xs leading-snug"
                        />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </ToolPanel>
    </div>
  )
}
