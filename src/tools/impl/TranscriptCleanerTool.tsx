import { Download, Eraser, Sparkles, Upload } from 'lucide-react'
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

type MergeMode = 'speaker' | 'gap' | 'paragraph' | 'lines'
type OutputFormat = 'text' | 'markdown'

interface TranscriptSegment {
  startSec: number | null
  endSec: number | null
  speaker: string | null
  text: string
}

const SAMPLE_TRANSCRIPT = `WEBVTT

1
00:00:01.200 --> 00:00:04.500
Speaker 1: 嗯，大家好，欢迎参加今天的周会，就是说我们先回顾一下 Q4 的进度。

2
00:00:04.600 --> 00:00:08.100
Speaker 1: 呃，前端的性能优化已经完成了 90%，那个首屏加载时间下降了 42%。

3
00:00:08.100 --> 00:00:08.900
Speaker 1: 呃，前端的性能优化已经完成了 90%，那个首屏加载时间下降了 42%。

4
00:00:12.400 --> 00:00:16.800
Speaker 2: Um, thanks! So, like, we also shipped <i>offline export</i> for all six new local tools.

5
00:00:17.200 --> 00:00:22.000
Speaker 2: You know, the next milestone is adding automated SEO & build verification before Friday.`

const TIMESTAMP_RANGE_RE =
  /^(\d{1,2}:)?\d{1,2}:\d{2}[.,]\d{1,3}\s*-->\s*(\d{1,2}:)?\d{1,2}:\d{2}[.,]\d{1,3}/
const LEADING_TS_RE =
  /^[\[(]?\s*(\d{1,2}:)?\d{1,2}:\d{2}(?:[.,]\d{1,3})?\s*[\])]?\s*[-–—:]?\s*/
const SPEAKER_LINE_RE = /^([^\s:：]{1,28}(?:\s+[^\s:：]{1,20})?)\s*[:：]\s+(.+)$/

function parseTimeToSec(ts: string): number | null {
  const clean = ts.trim().replace(',', '.')
  const parts = clean.split(':')
  if (parts.length === 2) {
    const m = Number(parts[0])
    const s = Number(parts[1])
    return Number.isNaN(m) || Number.isNaN(s) ? null : m * 60 + s
  }
  if (parts.length === 3) {
    const h = Number(parts[0])
    const m = Number(parts[1])
    const s = Number(parts[2])
    return Number.isNaN(h) || Number.isNaN(m) || Number.isNaN(s) ? null : h * 3600 + m * 60 + s
  }
  return null
}

function stripMarkup(text: string): string {
  return text
    .replace(/\{\\[^}]*\}/g, '') // ASS tags like {\an8}
    .replace(/<[^>]+>/g, '') // HTML/VTT tags like <i>, <c.color>
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
}

function removeFillers(text: string): string {
  let out = text
  // English fillers (word boundaries)
  out = out.replace(
    /\b(?:um+|uh+|er+|ah+|hmm+|you know|i mean|sort of|kind of|basically)\b[,.\s]*/gi,
    ' ',
  )
  // Standalone "like," filler
  out = out.replace(/(?:^|,\s*)\blike\s*,/gi, ',')
  // Chinese spoken fillers
  out = out.replace(/(?:^|[，,。！？\s])(?:嗯+|呃+|啊+|哦+|就是说|那个|然后呢)(?:[，,、\s]+|$)/g, (m) => {
    const leading = m[0]
    return /[，,。！？]/.test(leading) ? leading : ''
  })
  // Tidy duplicated punctuation and spaces
  out = out
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([,.;!?，。！？])/g, '$1')
    .replace(/([，,])\s*[，,]+/g, '$1')
    .replace(/^[,，、\s]+/, '')
    .trim()
  return out
}

function detectFormat(raw: string): string {
  if (/^\s*WEBVTT/i.test(raw)) return 'WebVTT (.vtt)'
  if (/\d+\r?\n\d{2}:\d{2}:\d{2},\d{3}\s*-->/.test(raw)) return 'SubRip (.srt)'
  if (/^[\[(]?\d{1,2}:\d{2}(?::\d{2})?[\])]?\s+/m.test(raw)) return 'Timestamped Log'
  if (/^[^\n:：]{1,24}[:：]\s+/m.test(raw)) return 'Speaker Transcript'
  return 'Plain Text'
}

function parseTranscript(raw: string): TranscriptSegment[] {
  const lines = raw.replace(/\r\n/g, '\n').split('\n')
  const segments: TranscriptSegment[] = []

  let curStart: number | null = null
  let curEnd: number | null = null
  let buffer: string[] = []
  let isVtt = false
  let skipBlock = false

  const flush = () => {
    const joined = buffer.join(' ').replace(/\s+/g, ' ').trim()
    buffer = []
    if (!joined) return
    let speaker: string | null = null
    let text = joined
    const spMatch = joined.match(SPEAKER_LINE_RE)
    if (spMatch) {
      speaker = spMatch[1].trim()
      text = spMatch[2].trim()
    }
    segments.push({ startSec: curStart, endSec: curEnd, speaker, text })
  }

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim()
    if (!trimmed) {
      skipBlock = false
      flush()
      curStart = null
      curEnd = null
      continue
    }
    if (skipBlock) {
      continue
    }
    if (/^WEBVTT/i.test(trimmed)) {
      isVtt = true
      continue
    }
    if (
      buffer.length === 0 &&
      curStart === null &&
      (isVtt
        ? /^(?:NOTE|STYLE|REGION)(?:\s|$)/i.test(trimmed)
        : /^(?:NOTE|STYLE|REGION)(?:\s|$)/.test(trimmed))
    ) {
      skipBlock = true
      continue
    }
    // Pure SRT numeric sequence index when followed by timestamp range
    if (/^\d+$/.test(trimmed) && i + 1 < lines.length && TIMESTAMP_RANGE_RE.test(lines[i + 1].trim())) {
      flush()
      continue
    }
    // SRT/VTT cue timing line
    if (TIMESTAMP_RANGE_RE.test(trimmed)) {
      flush()
      const [left, right] = trimmed.split('-->')
      curStart = parseTimeToSec(left)
      curEnd = parseTimeToSec(right.trim().split(/\s+/)[0])
      continue
    }
    // Standalone YouTube/Zoom timestamp line like "01:24" or "00:01:24"
    if (/^[\[(]?(\d{1,2}:)?\d{1,2}:\d{2}(?:[.,]\d{1,3})?[\])]?$/.test(trimmed)) {
      flush()
      curStart = parseTimeToSec(trimmed.replace(/[\[\]()]/g, ''))
      curEnd = null
      continue
    }
    // Inline leading timestamp "[00:01:24] Speaker: text"
    const leadMatch = trimmed.match(LEADING_TS_RE)
    if (leadMatch && leadMatch[0].trim()) {
      const tsToken = leadMatch[0].match(/(\d{1,2}:)?\d{1,2}:\d{2}(?:[.,]\d{1,3})?/)
      if (tsToken) {
        flush()
        curStart = parseTimeToSec(tsToken[0])
        curEnd = null
        const rest = trimmed.slice(leadMatch[0].length).trim()
        if (rest) buffer.push(rest)
        continue
      }
    }

    if (buffer.length > 0 && SPEAKER_LINE_RE.test(trimmed)) {
      flush()
      curStart = null
      curEnd = null
    }

    buffer.push(trimmed)
  }

  flush()
  return segments
}

function joinSmartText(a: string, b: string): string {
  if (!a) return b
  if (!b) return a
  const lastChar = a[a.length - 1]
  const firstChar = b[0]
  const isCjkEnd = /[\u4e00-\u9fff\u3040-\u30ff，。！？；：、]/.test(lastChar)
  const isCjkStart = /[\u4e00-\u9fff\u3040-\u30ff]/.test(firstChar)
  return isCjkEnd || isCjkStart ? `${a}${b}` : `${a} ${b}`
}

const COPY: Record<
  LocaleId,
  {
    inputTitle: string
    optionsTitle: string
    outputTitle: string
    upload: string
    loadSample: string
    clear: string
    detected: string
    mergeMode: string
    modeSpeaker: string
    modeGap: string
    modeParagraph: string
    modeLines: string
    gapSeconds: string
    stripTags: string
    dedupeAdjacent: string
    removeFillers: string
    keepSpeakers: string
    outputFormat: string
    formatText: string
    formatMarkdown: string
    speakerFilter: string
    allSpeakers: string
    speakerRename: string
    download: string
    statBefore: string
    statAfter: string
    statReduced: string
    statSegments: string
    noSpeakers: string
  }
> = {
  en: {
    inputTitle: 'Raw Transcript / Subtitles',
    optionsTitle: 'Cleaning & Merging Rules',
    outputTitle: 'Cleaned Reading Output',
    upload: 'Upload .srt/.vtt/.txt',
    loadSample: 'Sample',
    clear: 'Clear',
    detected: 'Detected',
    mergeMode: 'Paragraph Merging',
    modeSpeaker: 'Merge by Speaker Turn',
    modeGap: 'Split on Pause Gap (sec)',
    modeParagraph: 'Single Flowing Article',
    modeLines: 'Keep One Line per Cue',
    gapSeconds: 'Pause Gap Threshold (s)',
    stripTags: 'Strip HTML & ASS Tags',
    dedupeAdjacent: 'Remove Duplicate Lines',
    removeFillers: 'Remove Spoken Fillers (um/uh/嗯/呃)',
    keepSpeakers: 'Include Speaker Labels',
    outputFormat: 'Output Format',
    formatText: 'Plain Text (.txt)',
    formatMarkdown: 'Markdown (.md)',
    speakerFilter: 'Filter Speaker',
    allSpeakers: 'All Speakers',
    speakerRename: 'Rename Detected Speakers',
    download: 'Download',
    statBefore: 'Input Chars',
    statAfter: 'Output Chars',
    statReduced: 'Noise Stripped',
    statSegments: 'Cues Parsed',
    noSpeakers: 'No speaker prefixes detected in this transcript.',
  },
  'zh-CN': {
    inputTitle: '原始会议纪要 / 字幕粘贴区',
    optionsTitle: '清洗与分段规则',
    outputTitle: '清洗后的流畅阅读稿',
    upload: '上传字幕/文本',
    loadSample: '载入示例',
    clear: '清空',
    detected: '识别格式',
    mergeMode: '段落合并策略',
    modeSpeaker: '按说话人轮次合并段落',
    modeGap: '按停顿间隔分段（秒）',
    modeParagraph: '合并为整篇连贯正文',
    modeLines: '保留逐条纯文本行',
    gapSeconds: '停顿切分阈值（秒）',
    stripTags: '去除 HTML / ASS 样式标签',
    dedupeAdjacent: '剔除连续重复句',
    removeFillers: '过滤口癖词（嗯/呃/那个/um/uh）',
    keepSpeakers: '保留说话人标注',
    outputFormat: '输出格式',
    formatText: '纯文本 (.txt)',
    formatMarkdown: 'Markdown 纪要 (.md)',
    speakerFilter: '仅保留指定说话人',
    allSpeakers: '全部说话人',
    speakerRename: '说话人批量重命名',
    download: '导出文件',
    statBefore: '原始字符',
    statAfter: '清洗后字符',
    statReduced: '冗余精简率',
    statSegments: '解析字幕条数',
    noSpeakers: '当前文稿未检测到说话人前缀（如 Speaker 1:）。',
  },
  ja: {
    inputTitle: '元の文字起こし・字幕テキスト',
    optionsTitle: 'クリーニング＆段落結合設定',
    outputTitle: '整形済みテキスト',
    upload: 'ファイル読込',
    loadSample: 'サンプル',
    clear: 'クリア',
    detected: '検出形式',
    mergeMode: '段落の結合方式',
    modeSpeaker: '話者の切り替わりで結合',
    modeGap: '無音間隔で段落分割（秒）',
    modeParagraph: '連続した本文に結合',
    modeLines: '1キュー1行を維持',
    gapSeconds: '分割する間隔（秒）',
    stripTags: 'HTML / ASS タグを除去',
    dedupeAdjacent: '連続する重複行を除去',
    removeFillers: 'フィラー語を除去 (um/uh/嗯/呃)',
    keepSpeakers: '話者ラベルを残す',
    outputFormat: '出力形式',
    formatText: 'プレーンテキスト (.txt)',
    formatMarkdown: 'Markdown (.md)',
    speakerFilter: '話者フィルター',
    allSpeakers: 'すべての話者',
    speakerRename: '話者名の一括置換',
    download: 'ダウンロード',
    statBefore: '入力文字数',
    statAfter: '出力文字数',
    statReduced: '削減率',
    statSegments: '解析キュー数',
    noSpeakers: '話者プレフィックスは検出されませんでした。',
  },
}

export function TranscriptCleanerTool() {
  const copy = useLocalizedCopy(COPY)
  const fileRef = useRef<HTMLInputElement | null>(null)

  const [rawInput, setRawInput] = useState('')
  const [mergeMode, setMergeMode] = useState<MergeMode>('speaker')
  const [gapSeconds, setGapSeconds] = useState(3)
  const [stripTags, setStripTags] = useState(true)
  const [dedupeAdjacent, setDedupeAdjacent] = useState(true)
  const [stripFillers, setStripFillers] = useState(true)
  const [keepSpeakers, setKeepSpeakers] = useState(true)
  const [outputFormat, setOutputFormat] = useState<OutputFormat>('markdown')
  const [speakerFilter, setSpeakerFilter] = useState<string>('__ALL__')
  const [speakerRenames, setSpeakerRenames] = useState<Record<string, string>>({})

  const detectedFormat = useMemo(() => detectFormat(rawInput), [rawInput])
  const parsedSegments = useMemo(() => parseTranscript(rawInput), [rawInput])

  const detectedSpeakers = useMemo(() => {
    const set = new Set<string>()
    for (const seg of parsedSegments) {
      if (seg.speaker) set.add(seg.speaker)
    }
    return Array.from(set)
  }, [parsedSegments])

  const activeSpeakerFilter =
    speakerFilter !== '__ALL__' && detectedSpeakers.includes(speakerFilter)
      ? speakerFilter
      : '__ALL__'

  const cleanedOutput = useMemo(() => {
    const processed: TranscriptSegment[] = []
    let prevNormText = ''

    for (const seg of parsedSegments) {
      if (activeSpeakerFilter !== '__ALL__' && seg.speaker !== activeSpeakerFilter) continue
      let text = seg.text
      if (stripTags) text = stripMarkup(text)
      if (stripFillers) text = removeFillers(text)
      text = text.replace(/\s+/g, ' ').trim()
      if (!text) continue

      const norm = text.toLowerCase()
      if (dedupeAdjacent && norm === prevNormText) continue
      prevNormText = norm

      const mappedSpeaker = seg.speaker
        ? (speakerRenames[seg.speaker]?.trim() || seg.speaker)
        : null
      processed.push({ ...seg, speaker: mappedSpeaker, text })
    }

    if (processed.length === 0) return ''

    if (mergeMode === 'lines') {
      return processed
        .map((s) => {
          if (keepSpeakers && s.speaker) {
            return outputFormat === 'markdown' ? `**${s.speaker}**: ${s.text}` : `${s.speaker}: ${s.text}`
          }
          return s.text
        })
        .join('\n')
    }

    if (mergeMode === 'paragraph') {
      return processed.reduce((acc, s) => joinSmartText(acc, s.text), '')
    }

    const blocks: Array<{ speaker: string | null; text: string; lastEnd: number | null }> = []
    for (const seg of processed) {
      const prev = blocks[blocks.length - 1]
      const speakerChanged = prev && seg.speaker !== prev.speaker
      const gapExceeded =
        mergeMode === 'gap' &&
        prev &&
        prev.lastEnd !== null &&
        seg.startSec !== null &&
        seg.startSec - prev.lastEnd >= gapSeconds

      if (!prev || speakerChanged || gapExceeded) {
        blocks.push({ speaker: seg.speaker, text: seg.text, lastEnd: seg.endSec ?? seg.startSec })
      } else {
        prev.text = joinSmartText(prev.text, seg.text)
        prev.lastEnd = seg.endSec ?? seg.startSec ?? prev.lastEnd
      }
    }

    return blocks
      .map((b) => {
        if (keepSpeakers && b.speaker) {
          return outputFormat === 'markdown' ? `### ${b.speaker}\n\n${b.text}` : `${b.speaker}:\n${b.text}`
        }
        return b.text
      })
      .join('\n\n')
  }, [
    parsedSegments,
    activeSpeakerFilter,
    stripTags,
    stripFillers,
    dedupeAdjacent,
    speakerRenames,
    mergeMode,
    gapSeconds,
    keepSpeakers,
    outputFormat,
  ])

  const reductionPct =
    rawInput.length > 0
      ? Math.max(0, Math.round(((rawInput.length - cleanedOutput.length) / rawInput.length) * 100))
      : 0

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setRawInput(reader.result)
        setSpeakerFilter('__ALL__')
        setSpeakerRenames({})
      }
    }
    reader.readAsText(file)
  }

  const handleDownload = () => {
    const ext = outputFormat === 'markdown' ? 'md' : 'txt'
    const mime = outputFormat === 'markdown' ? 'text/markdown;charset=utf-8' : 'text/plain;charset=utf-8'
    const blob = new Blob([cleanedOutput], { type: mime })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `cleaned-transcript.${ext}`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label={copy.statBefore} value={rawInput.length} />
        <StatTile label={copy.statAfter} value={cleanedOutput.length} />
        <StatTile label={copy.statReduced} value={`${reductionPct}%`} />
        <StatTile label={copy.statSegments} value={parsedSegments.length} />
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        <ToolPanel
          title={copy.inputTitle}
          className="lg:col-span-7"
          actions={
            <div className="flex flex-wrap items-center gap-1.5">
              {rawInput.trim() && (
                <ToolBadge tone="accent2">{`${copy.detected}: ${detectedFormat}`}</ToolBadge>
              )}
              <input
                ref={fileRef}
                type="file"
                accept=".srt,.vtt,.txt,.md,.ass"
                className="hidden"
                onChange={handleFileUpload}
              />
              <ToolButton variant="secondary" size="sm" onClick={() => fileRef.current?.click()}>
                <Upload className="h-3.5 w-3.5" />
                <span>{copy.upload}</span>
              </ToolButton>
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => {
                  setRawInput(SAMPLE_TRANSCRIPT)
                  setSpeakerFilter('__ALL__')
                  setSpeakerRenames({})
                }}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{copy.loadSample}</span>
              </ToolButton>
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => {
                  setRawInput('')
                  setSpeakerFilter('__ALL__')
                }}
              >
                <Eraser className="h-3.5 w-3.5" />
                <span>{copy.clear}</span>
              </ToolButton>
            </div>
          }
        >
          <ToolTextarea
            rows={14}
            value={rawInput}
            onChange={(e) => setRawInput(e.target.value)}
            placeholder={SAMPLE_TRANSCRIPT}
            spellCheck={false}
            className="pt-mono text-xs leading-relaxed"
          />
        </ToolPanel>

        <ToolPanel title={copy.optionsTitle} className="lg:col-span-5">
          <div className="space-y-3.5">
            <div className="grid gap-3 sm:grid-cols-2">
              <ToolField label={copy.mergeMode}>
                <ToolSelect
                  value={mergeMode}
                  onChange={(e) => setMergeMode(e.target.value as MergeMode)}
                >
                  <option value="speaker">{copy.modeSpeaker}</option>
                  <option value="gap">{copy.modeGap}</option>
                  <option value="paragraph">{copy.modeParagraph}</option>
                  <option value="lines">{copy.modeLines}</option>
                </ToolSelect>
              </ToolField>

              <ToolField label={copy.outputFormat}>
                <ToolSelect
                  value={outputFormat}
                  onChange={(e) => setOutputFormat(e.target.value as OutputFormat)}
                >
                  <option value="markdown">{copy.formatMarkdown}</option>
                  <option value="text">{copy.formatText}</option>
                </ToolSelect>
              </ToolField>
            </div>

            {mergeMode === 'gap' && (
              <ToolField label={`${copy.gapSeconds} (${gapSeconds}s)`}>
                <input
                  type="range"
                  min={1}
                  max={15}
                  value={gapSeconds}
                  onChange={(e) => setGapSeconds(Number(e.target.value))}
                  className="w-full accent-[var(--pt-accent)]"
                />
              </ToolField>
            )}

            <div className="space-y-2 border-y border-[var(--pt-border)] py-3">
              <ToolToggle checked={stripTags} onChange={setStripTags} label={copy.stripTags} />
              <ToolToggle
                checked={dedupeAdjacent}
                onChange={setDedupeAdjacent}
                label={copy.dedupeAdjacent}
              />
              <ToolToggle
                checked={stripFillers}
                onChange={setStripFillers}
                label={copy.removeFillers}
              />
              <ToolToggle
                checked={keepSpeakers}
                onChange={setKeepSpeakers}
                label={copy.keepSpeakers}
              />
            </div>

            {detectedSpeakers.length > 0 ? (
              <div className="space-y-2.5">
                <ToolField label={copy.speakerFilter}>
                  <ToolSelect
                    value={activeSpeakerFilter}
                    onChange={(e) => setSpeakerFilter(e.target.value)}
                  >
                    <option value="__ALL__">{copy.allSpeakers}</option>
                    {detectedSpeakers.map((sp) => (
                      <option key={sp} value={sp}>
                        {sp}
                      </option>
                    ))}
                  </ToolSelect>
                </ToolField>

                <ToolField label={copy.speakerRename}>
                  <div className="space-y-1.5">
                    {detectedSpeakers.map((sp) => (
                      <div key={sp} className="flex items-center gap-2">
                        <span className="w-24 truncate pt-mono text-xs text-[var(--pt-ink-muted)]">
                          {sp}
                        </span>
                        <span className="text-xs text-[var(--pt-ink-muted)]">→</span>
                        <ToolInput
                          size="sm"
                          value={speakerRenames[sp] ?? ''}
                          onChange={(e) =>
                            setSpeakerRenames((prev) => ({ ...prev, [sp]: e.target.value }))
                          }
                          placeholder={sp}
                          className="flex-1 py-1"
                        />
                      </div>
                    ))}
                  </div>
                </ToolField>
              </div>
            ) : (
              <p className="text-xs text-[var(--pt-ink-muted)]">{copy.noSpeakers}</p>
            )}
          </div>
        </ToolPanel>
      </div>

      <ToolPanel
        title={copy.outputTitle}
        actions={
          <div className="flex items-center gap-2">
            <CopyButton value={cleanedOutput} />
            <ToolButton
              variant="primary"
              size="sm"
              disabled={!cleanedOutput}
              onClick={handleDownload}
            >
              <Download className="h-3.5 w-3.5" />
              <span>{copy.download}</span>
            </ToolButton>
          </div>
        }
      >
        <CodeOutput value={cleanedOutput} copyable={false} className="max-h-96 overflow-y-auto whitespace-pre-wrap break-words" />
      </ToolPanel>
    </div>
  )
}
