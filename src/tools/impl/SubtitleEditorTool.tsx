import {
  Clock,
  Download,
  FileUp,
  Film,
  Merge,
  Pause,
  Play,
  Plus,
  Scissors,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolTextarea,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

interface SubtitleCue {
  id: string
  startMs: number
  endMs: number
  text: string
}

function pad(n: number, len = 2): string {
  return String(Math.max(0, Math.floor(n))).padStart(len, '0')
}

function formatTimecode(ms: number, separator: ',' | '.' = ','): string {
  const safe = Number.isFinite(ms) ? ms : 0
  const clamped = Math.max(0, Math.round(safe))
  const hours = Math.floor(clamped / 3_600_000)
  const mins = Math.floor((clamped % 3_600_000) / 60_000)
  const secs = Math.floor((clamped % 60_000) / 1000)
  const millis = clamped % 1000
  return `${pad(hours)}:${pad(mins)}:${pad(secs)}${separator}${pad(millis, 3)}`
}

function parseTimecode(raw: string): number | null {
  const s = raw.trim().replace(',', '.')
  if (!s) return null
  // Pure seconds like "12.5"
  if (/^\d+(?:\.\d+)?$/.test(s)) {
    const ms = Math.round(Number.parseFloat(s) * 1000)
    return Number.isFinite(ms) ? Math.max(0, ms) : null
  }
  const parts = s.split(':')
  if (parts.length === 2) {
    if (!/^\d+$/.test(parts[0]) || !/^\d+(?:\.\d+)?$/.test(parts[1])) return null
    const m = Number.parseInt(parts[0], 10)
    const sec = Number.parseFloat(parts[1])
    if (!Number.isFinite(m) || !Number.isFinite(sec)) return null
    const ms = Math.round((m * 60 + sec) * 1000)
    return Number.isFinite(ms) ? Math.max(0, ms) : null
  }
  if (parts.length === 3) {
    if (!/^\d+$/.test(parts[0]) || !/^\d+$/.test(parts[1]) || !/^\d+(?:\.\d+)?$/.test(parts[2])) return null
    const h = Number.parseInt(parts[0], 10)
    const m = Number.parseInt(parts[1], 10)
    const sec = Number.parseFloat(parts[2])
    if (!Number.isFinite(h) || !Number.isFinite(m) || !Number.isFinite(sec)) return null
    const ms = Math.round((h * 3600 + m * 60 + sec) * 1000)
    return Number.isFinite(ms) ? Math.max(0, ms) : null
  }
  return null
}

function parseSrtOrVtt(source: string): SubtitleCue[] {
  const normalized = source.replace(/\r\n?/g, '\n').replace(/^\uFEFF/, '')
  const blocks = normalized.split(/\n{2,}/)
  const cues: SubtitleCue[] = []

  for (const block of blocks) {
    const lines = block
      .split('\n')
      .map((l) => l.trimEnd())
      .filter((l) => l.length > 0)
    if (lines.length === 0) continue
    if (lines[0].startsWith('WEBVTT') || lines[0].startsWith('NOTE')) continue

    const arrowIdx = lines.findIndex((l) => l.includes('-->'))
    if (arrowIdx === -1) continue
    const timeLine = lines[arrowIdx]
    const [startRaw, endRawWithMeta] = timeLine.split('-->')
    if (!startRaw || !endRawWithMeta) continue
    const endRaw = endRawWithMeta.trim().split(/\s+/)[0]
    const startMs = parseTimecode(startRaw)
    const endMs = parseTimecode(endRaw)
    if (startMs === null || endMs === null) continue

    const text = lines
      .slice(arrowIdx + 1)
      .join('\n')
      .trim()

    cues.push({
      id: `cue-${cues.length + 1}-${Math.random().toString(36).slice(2, 7)}`,
      startMs,
      endMs: Math.max(startMs + 200, endMs),
      text,
    })
  }

  return cues.sort((a, b) => a.startMs - b.startMs)
}

function serializeSrt(cues: SubtitleCue[]): string {
  return [...cues]
    .sort((a, b) => a.startMs - b.startMs)
    .map(
      (c, i) =>
        `${i + 1}\n${formatTimecode(c.startMs, ',')} --> ${formatTimecode(c.endMs, ',')}\n${c.text}`,
    )
    .join('\n\n')
}

function serializeVtt(cues: SubtitleCue[]): string {
  const body = [...cues]
    .sort((a, b) => a.startMs - b.startMs)
    .map(
      (c, i) =>
        `${i + 1}\n${formatTimecode(c.startMs, '.')} --> ${formatTimecode(c.endMs, '.')}\n${c.text}`,
    )
    .join('\n\n')
  return `WEBVTT\n\n${body}`
}

function downloadText(content: string, filename: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1500)
}

const DEMO_CUES: SubtitleCue[] = [
  {
    id: 'demo-1',
    startMs: 500,
    endMs: 3600,
    text: 'Welcome to the local visual subtitle editor.',
  },
  {
    id: 'demo-2',
    startMs: 3900,
    endMs: 7400,
    text: 'Load any MP4 or WebM video to sync cues frame by frame,\nor edit SRT and WebVTT files directly.',
  },
  {
    id: 'demo-3',
    startMs: 7800,
    endMs: 11200,
    text: 'Split long lines, merge adjacent cues, shift timings,\nand check reading speed (CPS) before exporting.',
  },
  {
    id: 'demo-4',
    startMs: 11600,
    endMs: 15000,
    text: 'Everything runs 100% locally in your browser — zero uploads.',
  },
]

const COPY: Record<
  LocaleId,
  {
    stageTitle: string
    stageEyebrow: string
    loadVideo: string
    removeVideo: string
    importSub: string
    loadDemo: string
    pasteToggle: string
    pastePlaceholder: string
    parsePasteBtn: string
    cuesTitle: string
    cuesEyebrow: string
    addCue: string
    shiftLabel: string
    shiftApply: string
    searchPlaceholder: string
    exportSrt: string
    exportVtt: string
    copySrt: string
    copyPlain: string
    setIn: string
    setOut: string
    splitBtn: string
    mergeNextBtn: string
    deleteBtn: string
    statCues: string
    statDuration: string
    statAvgCps: string
    statWarnings: string
    noVideoHint: string
    play: string
    pause: string
    overlapWarn: string
    fastCpsWarn: string
    shortDurWarn: string
    activePreviewLabel: string
    noActiveCue: string
    startLabel: string
    endLabel: string
  }
> = {
  en: {
    stageTitle: 'Video & Live Caption Preview',
    stageEyebrow: 'SYNC PLAYHEAD · INSTANT OVERLAY',
    loadVideo: 'Load Local Video',
    removeVideo: 'Unload Video',
    importSub: 'Import SRT / VTT',
    loadDemo: 'Reset Demo',
    pasteToggle: 'Paste SRT/VTT',
    pastePlaceholder: 'Paste raw SRT or WebVTT text here…',
    parsePasteBtn: 'Parse & Replace Cues',
    cuesTitle: 'Subtitle Cues Timeline',
    cuesEyebrow: 'CLICK TIME TO SEEK · SPLIT · MERGE · CPS CHECK',
    addCue: 'Add Cue',
    shiftLabel: 'Shift All (ms)',
    shiftApply: 'Apply Shift',
    searchPlaceholder: 'Filter cues by text…',
    exportSrt: 'Download .SRT',
    exportVtt: 'Download .VTT',
    copySrt: 'Copy SRT',
    copyPlain: 'Copy Text',
    setIn: 'Set In',
    setOut: 'Set Out',
    splitBtn: 'Split',
    mergeNextBtn: 'Merge Next',
    deleteBtn: 'Delete',
    statCues: 'Total Cues',
    statDuration: 'Timeline Span',
    statAvgCps: 'Avg Reading Speed',
    statWarnings: 'QC Warnings',
    noVideoHint: 'No local video loaded — using virtual playhead stage (click Play or scrub timeline)',
    play: 'Play',
    pause: 'Pause',
    overlapWarn: 'Overlap',
    fastCpsWarn: 'Fast CPS',
    shortDurWarn: 'Too Short',
    activePreviewLabel: 'Live Subtitle Overlay',
    noActiveCue: '(No active cue at current playhead)',
    startLabel: 'Start',
    endLabel: 'End',
  },
  'zh-CN': {
    stageTitle: '视频画面与实时字幕预览',
    stageEyebrow: '同步播放头 · 实时画面叠加',
    loadVideo: '载入本地视频',
    removeVideo: '移除视频',
    importSub: '导入 SRT / VTT',
    loadDemo: '恢复示例字幕',
    pasteToggle: '粘贴 SRT/VTT',
    pastePlaceholder: '在此粘贴完整的 SRT 或 WebVTT 字幕源码…',
    parsePasteBtn: '解析并载入条目',
    cuesTitle: '字幕条目时间轴编辑',
    cuesEyebrow: '支持拆分、合并、批量平移与语速（CPS）质检',
    addCue: '新增字幕',
    shiftLabel: '全局时间偏移 (ms)',
    shiftApply: '批量平移',
    searchPlaceholder: '搜索字幕文本…',
    exportSrt: '导出 .SRT',
    exportVtt: '导出 .VTT',
    copySrt: '复制 SRT',
    copyPlain: '复制纯文本',
    setIn: '设为当前入点',
    setOut: '设为当前出点',
    splitBtn: '拆分',
    mergeNextBtn: '合并下一条',
    deleteBtn: '删除',
    statCues: '字幕总条数',
    statDuration: '总时长跨度',
    statAvgCps: '平均语速 (字/秒)',
    statWarnings: '质检告警',
    noVideoHint: '未载入视频 — 当前使用虚拟播放头预览（可直接点击播放或拖动进度条打轴）',
    play: '播放',
    pause: '暂停',
    overlapWarn: '时间重叠',
    fastCpsWarn: '语速过快',
    shortDurWarn: '时长过短',
    activePreviewLabel: '实时字幕叠加预览',
    noActiveCue: '（当前时间点无字幕）',
    startLabel: '开始时间',
    endLabel: '结束时间',
  },
  ja: {
    stageTitle: '動画＆リアルタイム字幕プレビュー',
    stageEyebrow: 'プレイヘッド同期・オーバーレイ表示',
    loadVideo: 'ローカル動画を読込',
    removeVideo: '動画を解除',
    importSub: 'SRT / VTT を読込',
    loadDemo: 'サンプルに戻す',
    pasteToggle: 'SRT/VTT 貼付',
    pastePlaceholder: 'SRT または WebVTT のテキストを貼り付け…',
    parsePasteBtn: '解析して置換',
    cuesTitle: '字幕キュータイムライン',
    cuesEyebrow: '分割・結合・一括シフト・CPS チェック対応',
    addCue: '字幕を追加',
    shiftLabel: '一括時間シフト (ms)',
    shiftApply: '適用',
    searchPlaceholder: '字幕テキストを検索…',
    exportSrt: '.SRT を保存',
    exportVtt: '.VTT を保存',
    copySrt: 'SRT コピー',
    copyPlain: '本文コピー',
    setIn: '開始を現在位置へ',
    setOut: '終了を現在位置へ',
    splitBtn: '分割',
    mergeNextBtn: '次と結合',
    deleteBtn: '削除',
    statCues: 'キュー総数',
    statDuration: '総尺',
    statAvgCps: '平均文字/秒',
    statWarnings: '警告件数',
    noVideoHint: '動画未読込 — 仮想プレイヘッドでプレビュー中（再生・シーク可能）',
    play: '再生',
    pause: '一時停止',
    overlapWarn: '時間重複',
    fastCpsWarn: 'CPS 過多',
    shortDurWarn: '短すぎ',
    activePreviewLabel: 'ライブ字幕オーバーレイ',
    noActiveCue: '（この時刻に表示される字幕はありません）',
    startLabel: '開始',
    endLabel: '終了',
  },
}

export function SubtitleEditorTool() {
  const copy = useLocalizedCopy(COPY)
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const videoInputRef = useRef<HTMLInputElement | null>(null)
  const subInputRef = useRef<HTMLInputElement | null>(null)

  const [cues, setCues] = useState<SubtitleCue[]>(DEMO_CUES)
  const [videoUrl, setVideoUrl] = useState<string | null>(null)
  const [videoName, setVideoName] = useState<string>('')
  const [videoDurationMs, setVideoDurationMs] = useState<number>(0)
  const [currentTimeMs, setCurrentTimeMs] = useState<number>(1200)
  const [isPlaying, setIsPlaying] = useState<boolean>(false)
  const [searchQuery, setSearchQuery] = useState<string>('')
  const [shiftMs, setShiftMs] = useState<string>('500')
  const [showPasteBox, setShowPasteBox] = useState<boolean>(false)
  const [pasteSource, setPasteSource] = useState<string>('')

  useEffect(() => {
    return () => {
      if (videoUrl) URL.revokeObjectURL(videoUrl)
    }
  }, [videoUrl])

  const maxTimelineMs = useMemo(() => {
    const lastEnd = cues.reduce((max, c) => Math.max(max, Number.isFinite(c.endMs) ? c.endMs : 0), 0)
    const safeVideoDur = Number.isFinite(videoDurationMs) && videoDurationMs > 0 ? videoDurationMs : 0
    return Math.max(16_000, safeVideoDur, lastEnd + 1000)
  }, [cues, videoDurationMs])

  // Virtual timer when no video is loaded
  useEffect(() => {
    if (videoUrl || !isPlaying) return
    let last = performance.now()
    const timer = window.setInterval(() => {
      const now = performance.now()
      const delta = now - last
      last = now
      setCurrentTimeMs((prev) => {
        const next = prev + delta
        if (next >= maxTimelineMs) {
          setIsPlaying(false)
          return 0
        }
        return next
      })
    }, 50)
    return () => window.clearInterval(timer)
  }, [videoUrl, isPlaying, maxTimelineMs])

  const seekTo = (ms: number) => {
    if (!Number.isFinite(ms)) return
    const safeMax = Number.isFinite(maxTimelineMs) && maxTimelineMs > 0 ? maxTimelineMs : 16_000
    const clamped = Math.max(0, Math.min(safeMax, ms))
    setCurrentTimeMs(clamped)
    if (videoRef.current) {
      const targetSec = clamped / 1000
      if (Number.isFinite(targetSec)) {
        videoRef.current.currentTime = targetSec
      }
    }
  }

  const togglePlay = () => {
    if (videoRef.current && videoUrl) {
      if (videoRef.current.paused) {
        void videoRef.current.play()
        setIsPlaying(true)
      } else {
        videoRef.current.pause()
        setIsPlaying(false)
      }
    } else {
      setIsPlaying((p) => !p)
    }
  }

  const handleLoadVideo = (file: File) => {
    if (videoUrl) URL.revokeObjectURL(videoUrl)
    const nextUrl = URL.createObjectURL(file)
    setVideoUrl(nextUrl)
    setVideoName(file.name)
    setVideoDurationMs(0)
    setIsPlaying(false)
    setCurrentTimeMs(0)
  }

  const syncVideoDuration = (videoEl: HTMLVideoElement) => {
    const d = videoEl.duration
    if (Number.isFinite(d) && d > 0) {
      setVideoDurationMs(Math.round(d * 1000))
    }
  }

  const handleImportSub = async (file: File) => {
    const text = await file.text()
    const parsed = parseSrtOrVtt(text)
    if (parsed.length > 0) {
      setCues(parsed)
      seekTo(parsed[0].startMs)
    }
  }

  const activeCues = useMemo(
    () => cues.filter((c) => currentTimeMs >= c.startMs && currentTimeMs <= c.endMs),
    [cues, currentTimeMs],
  )

  const stats = useMemo(() => {
    let totalCps = 0
    let warnings = 0
    const warnById = new Map<string, string[]>()

    cues.forEach((c, idx) => {
      const durSec = Math.max(0.05, (c.endMs - c.startMs) / 1000)
      const chars = c.text.replace(/\s+/g, '').length
      const cps = chars / durSec
      totalCps += cps

      const w: string[] = []
      if (idx > 0 && c.startMs < cues[idx - 1].endMs) w.push(copy.overlapWarn)
      if (cps > 22) w.push(copy.fastCpsWarn)
      if (c.endMs - c.startMs < 600) w.push(copy.shortDurWarn)
      if (w.length > 0) {
        warnings += w.length
        warnById.set(c.id, w)
      }
    })

    const spanMs = cues.reduce((max, c) => Math.max(max, c.endMs), 0)
    return {
      avgCps: cues.length > 0 ? totalCps / cues.length : 0,
      spanMs,
      warnings,
      warnById,
    }
  }, [cues, copy.overlapWarn, copy.fastCpsWarn, copy.shortDurWarn])

  const cueIndexById = useMemo(() => {
    const map = new Map<string, number>()
    cues.forEach((c, i) => map.set(c.id, i))
    return map
  }, [cues])

  const isFiltered = Boolean(searchQuery.trim())

  const filteredCues = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return cues
    return cues.filter((c) => c.text.toLowerCase().includes(q))
  }, [cues, searchQuery])

  const updateCue = (id: string, patch: Partial<SubtitleCue>) => {
    setCues((prev) => {
      const next = prev.map((c) => (c.id === id ? { ...c, ...patch } : c))
      return patch.startMs !== undefined
        ? next.sort((a, b) => a.startMs - b.startMs)
        : next
    })
  }

  const addCueAtPlayhead = () => {
    const startMs = Math.round(currentTimeMs)
    const endMs = startMs + 3000
    const nextCue: SubtitleCue = {
      id: `cue-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      startMs,
      endMs,
      text: 'New subtitle line',
    }
    setCues((prev) => [...prev, nextCue].sort((a, b) => a.startMs - b.startMs))
  }

  const splitCue = (id: string) => {
    setCues((prev) => {
      const idx = prev.findIndex((c) => c.id === id)
      if (idx === -1) return prev
      const c = prev[idx]
      const midMs = Math.round((c.startMs + c.endMs) / 2)
      const lines = c.text.split('\n')
      let firstText = c.text
      let secondText = ''
      if (lines.length >= 2) {
        const half = Math.ceil(lines.length / 2)
        firstText = lines.slice(0, half).join('\n')
        secondText = lines.slice(half).join('\n')
      } else {
        const words = c.text.split(/\s+/)
        if (words.length >= 2) {
          const half = Math.ceil(words.length / 2)
          firstText = words.slice(0, half).join(' ')
          secondText = words.slice(half).join(' ')
        } else {
          const midChar = Math.ceil(c.text.length / 2)
          firstText = c.text.slice(0, midChar)
          secondText = c.text.slice(midChar)
        }
      }
      const next = [...prev]
      next.splice(
        idx,
        1,
        { ...c, endMs: midMs, text: firstText.trim() || c.text },
        {
          id: `cue-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          startMs: midMs + 10,
          endMs: Math.max(midMs + 400, c.endMs),
          text: secondText.trim() || '…',
        },
      )
      return next
    })
  }

  const mergeWithNext = (id: string) => {
    setCues((prev) => {
      const idx = prev.findIndex((c) => c.id === id)
      if (idx === -1 || idx >= prev.length - 1) return prev
      const a = prev[idx]
      const b = prev[idx + 1]
      const merged: SubtitleCue = {
        ...a,
        endMs: Math.max(a.endMs, b.endMs),
        text: `${a.text}\n${b.text}`.trim(),
      }
      const next = [...prev]
      next.splice(idx, 2, merged)
      return next
    })
  }

  const deleteCue = (id: string) => {
    setCues((prev) => prev.filter((c) => c.id !== id))
  }

  const applyGlobalShift = () => {
    const delta = Number.parseInt(shiftMs, 10)
    if (!Number.isFinite(delta) || delta === 0) return
    setCues((prev) =>
      prev
        .map((c) => {
          const nextStart = Math.max(0, c.startMs + delta)
          return {
            ...c,
            startMs: nextStart,
            endMs: Math.max(nextStart + 200, c.endMs + delta),
          }
        })
        .sort((a, b) => a.startMs - b.startMs),
    )
  }

  const srtOutput = useMemo(() => serializeSrt(cues), [cues])
  const vttOutput = useMemo(() => serializeVtt(cues), [cues])
  const plainOutput = useMemo(() => cues.map((c) => c.text).join('\n'), [cues])

  return (
    <div className="space-y-4">
      {/* Summary Stats */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label={copy.statCues} value={cues.length} />
        <StatTile label={copy.statDuration} value={formatTimecode(stats.spanMs, '.').slice(0, 8)} />
        <StatTile label={copy.statAvgCps} value={`${stats.avgCps.toFixed(1)} CPS`} />
        <StatTile label={copy.statWarnings} value={stats.warnings} />
      </div>

      {/* Video Stage + Actions */}
      <ToolPanel
        eyebrow={copy.stageEyebrow}
        title={copy.stageTitle}
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            <input
              ref={videoInputRef}
              type="file"
              accept="video/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) handleLoadVideo(file)
                e.target.value = ''
              }}
            />
            <input
              ref={subInputRef}
              type="file"
              accept=".srt,.vtt,text/plain"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) void handleImportSub(file)
                e.target.value = ''
              }}
            />
            <ToolButton size="sm" variant="primary" onClick={() => videoInputRef.current?.click()}>
              <Film className="h-3.5 w-3.5" />
              {copy.loadVideo}
            </ToolButton>
            {videoUrl && (
              <ToolButton
                size="sm"
                variant="ghost"
                onClick={() => {
                  URL.revokeObjectURL(videoUrl)
                  setVideoUrl(null)
                  setVideoName('')
                  setVideoDurationMs(0)
                  setIsPlaying(false)
                }}
              >
                {copy.removeVideo}
              </ToolButton>
            )}
            <ToolButton size="sm" variant="secondary" onClick={() => subInputRef.current?.click()}>
              <FileUp className="h-3.5 w-3.5" />
              {copy.importSub}
            </ToolButton>
            <ToolButton
              size="sm"
              variant="ghost"
              onClick={() => setShowPasteBox((v) => !v)}
            >
              {copy.pasteToggle}
            </ToolButton>
            <ToolButton
              size="sm"
              variant="ghost"
              onClick={() => {
                setCues(DEMO_CUES)
                seekTo(1200)
              }}
            >
              <Sparkles className="h-3.5 w-3.5" />
              {copy.loadDemo}
            </ToolButton>
          </div>
        }
      >
        <div className="space-y-3">
          {showPasteBox && (
            <div className="space-y-2 rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3">
              <ToolTextarea
                rows={5}
                value={pasteSource}
                onChange={(e) => setPasteSource(e.target.value)}
                placeholder={copy.pastePlaceholder}
                className="w-full pt-mono text-xs"
              />
              <div className="flex justify-end gap-2">
                <ToolButton
                  size="sm"
                  variant="primary"
                  onClick={() => {
                    const parsed = parseSrtOrVtt(pasteSource)
                    if (parsed.length > 0) {
                      setCues(parsed)
                      seekTo(parsed[0].startMs)
                      setShowPasteBox(false)
                    }
                  }}
                >
                  {copy.parsePasteBtn}
                </ToolButton>
              </div>
            </div>
          )}

          {/* Stage Box */}
          <div className="relative overflow-hidden rounded-[var(--pt-radius-card)] border border-[var(--pt-border)] bg-[#0b0b0d]">
            {videoUrl ? (
              <video
                ref={videoRef}
                src={videoUrl}
                onTimeUpdate={(e) => {
                  const t = e.currentTarget.currentTime
                  if (Number.isFinite(t)) setCurrentTimeMs(Math.max(0, t * 1000))
                }}
                onLoadedMetadata={(e) => syncVideoDuration(e.currentTarget)}
                onDurationChange={(e) => syncVideoDuration(e.currentTarget)}
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
                className="mx-auto max-h-[340px] w-full bg-black object-contain"
              />
            ) : (
              <div className="flex h-48 flex-col items-center justify-center gap-2 px-4 text-center sm:h-56">
                <span className="pt-mono text-xs uppercase tracking-widest text-white/45">
                  {copy.activePreviewLabel}
                </span>
                <p className="max-w-lg text-xs text-white/60">{copy.noVideoHint}</p>
              </div>
            )}

            {/* Live Caption Overlay */}
            <div className="pointer-events-none absolute inset-x-4 bottom-3 flex justify-center">
              {activeCues.length > 0 ? (
                <div className="max-w-[90%] rounded-lg bg-black/80 px-4 py-2 text-center text-sm font-medium leading-snug whitespace-pre-wrap text-white shadow-lg ring-1 ring-white/15 sm:text-base">
                  {activeCues.map((c) => c.text).join('\n')}
                </div>
              ) : (
                <span className="rounded bg-black/50 px-2.5 py-1 text-xs text-white/45">
                  {copy.noActiveCue}
                </span>
              )}
            </div>
          </div>

          {/* Transport Scrubber */}
          <div className="flex flex-wrap items-center gap-3 rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-2">
            <ToolButton size="sm" variant="primary" onClick={togglePlay}>
              {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {isPlaying ? copy.pause : copy.play}
            </ToolButton>

            <span className="pt-mono text-xs font-semibold text-[var(--pt-ink)]">
              {formatTimecode(currentTimeMs, '.')}
            </span>

            <input
              type="range"
              min={0}
              max={maxTimelineMs}
              step={50}
              value={Math.min(currentTimeMs, maxTimelineMs)}
              onChange={(e) => seekTo(Number(e.target.value))}
              className="min-w-[140px] flex-1 accent-[var(--pt-accent)]"
            />

            <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">
              {formatTimecode(maxTimelineMs, '.').slice(0, 8)}
            </span>

            {videoName && <ToolBadge tone="neutral">{videoName}</ToolBadge>}
          </div>
        </div>
      </ToolPanel>

      {/* Cue Editor + Export */}
      <ToolPanel
        eyebrow={copy.cuesEyebrow}
        title={copy.cuesTitle}
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            <ToolButton size="sm" variant="primary" onClick={addCueAtPlayhead}>
              <Plus className="h-3.5 w-3.5" />
              {copy.addCue}
            </ToolButton>
            <ToolButton
              size="sm"
              variant="secondary"
              onClick={() => downloadText(srtOutput, 'subtitles.srt')}
            >
              <Download className="h-3.5 w-3.5" />
              {copy.exportSrt}
            </ToolButton>
            <ToolButton
              size="sm"
              variant="secondary"
              onClick={() => downloadText(vttOutput, 'subtitles.vtt', 'text/vtt;charset=utf-8')}
            >
              <Download className="h-3.5 w-3.5" />
              {copy.exportVtt}
            </ToolButton>
            <CopyButton value={srtOutput} label={copy.copySrt} />
            <CopyButton value={plainOutput} label={copy.copyPlain} />
          </div>
        }
      >
        <div className="space-y-3">
          {/* Search + Global Time Shift */}
          <div className="grid gap-3 sm:grid-cols-12">
            <div className="relative sm:col-span-7">
              <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-[var(--pt-ink-muted)]" />
              <ToolInput
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={copy.searchPlaceholder}
                className="w-full pl-8 text-xs"
              />
            </div>

            <div className="flex items-center gap-2 sm:col-span-5">
              <Clock className="h-4 w-4 shrink-0 text-[var(--pt-ink-muted)]" />
              <ToolInput
                type="number"
                step={100}
                value={shiftMs}
                onChange={(e) => setShiftMs(e.target.value)}
                aria-label={copy.shiftLabel}
                placeholder="±500"
                className="w-28 pt-mono text-xs"
              />
              <ToolButton size="sm" variant="secondary" onClick={applyGlobalShift}>
                {copy.shiftApply}
              </ToolButton>
            </div>
          </div>

          {/* Cue Cards */}
          <div className="max-h-[540px] space-y-2.5 overflow-y-auto pr-1">
            {filteredCues.map((cue, idx) => {
              const realIdx = cueIndexById.get(cue.id) ?? idx
              const isActive = currentTimeMs >= cue.startMs && currentTimeMs <= cue.endMs
              const durSec = Math.max(0.05, (cue.endMs - cue.startMs) / 1000)
              const cps = cue.text.replace(/\s+/g, '').length / durSec
              const warnings = stats.warnById.get(cue.id) ?? []

              return (
                <div
                  key={cue.id}
                  className={`rounded-[var(--pt-radius-input)] border p-3 transition-colors ${
                    isActive
                      ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)]'
                      : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)]'
                  }`}
                >
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => seekTo(cue.startMs)}
                        className="cursor-pointer rounded bg-[var(--pt-surface)] px-2 py-0.5 pt-mono text-xs font-bold text-[var(--pt-accent)] ring-1 ring-[var(--pt-border)] hover:ring-[var(--pt-accent)]"
                      >
                        #{realIdx + 1}
                      </button>
                      <ToolBadge tone="neutral">{durSec.toFixed(2)}s</ToolBadge>
                      <ToolBadge tone={cps > 22 ? 'danger' : 'accent2'}>
                        {cps.toFixed(1)} CPS
                      </ToolBadge>
                      {warnings.map((w) => (
                        <ToolBadge key={w} tone="danger">
                          {w}
                        </ToolBadge>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-1">
                      <ToolButton
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          updateCue(cue.id, {
                            startMs: Math.round(currentTimeMs),
                            endMs: Math.max(Math.round(currentTimeMs) + 400, cue.endMs),
                          })
                        }
                      >
                        {copy.setIn}
                      </ToolButton>
                      <ToolButton
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          updateCue(cue.id, {
                            endMs: Math.max(cue.startMs + 200, Math.round(currentTimeMs)),
                          })
                        }
                      >
                        {copy.setOut}
                      </ToolButton>
                      <ToolButton size="sm" variant="ghost" onClick={() => splitCue(cue.id)}>
                        <Scissors className="h-3.5 w-3.5" />
                        {copy.splitBtn}
                      </ToolButton>
                      <ToolButton
                        size="sm"
                        variant="ghost"
                        disabled={isFiltered || realIdx >= cues.length - 1}
                        onClick={() => mergeWithNext(cue.id)}
                      >
                        <Merge className="h-3.5 w-3.5" />
                        {copy.mergeNextBtn}
                      </ToolButton>
                      <ToolButton
                        size="sm"
                        variant="ghost"
                        title={copy.deleteBtn}
                        onClick={() => deleteCue(cue.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-[var(--pt-danger)]" />
                      </ToolButton>
                    </div>
                  </div>

                  <div className="grid gap-2.5 sm:grid-cols-12">
                    <div className="grid grid-cols-2 gap-2 sm:col-span-4 sm:grid-cols-1">
                      <ToolField label={copy.startLabel}>
                        <ToolInput
                          defaultValue={formatTimecode(cue.startMs, ',')}
                          key={`${cue.id}-s-${cue.startMs}`}
                          onBlur={(e) => {
                            const parsed = parseTimecode(e.currentTarget.value)
                            if (parsed === null) {
                              e.currentTarget.value = formatTimecode(cue.startMs, ',')
                              return
                            }
                            e.currentTarget.value = formatTimecode(parsed, ',')
                            updateCue(cue.id, {
                              startMs: parsed,
                              endMs: Math.max(parsed + 200, cue.endMs),
                            })
                          }}
                          className="w-full pt-mono text-xs"
                        />
                      </ToolField>
                      <ToolField label={copy.endLabel}>
                        <ToolInput
                          defaultValue={formatTimecode(cue.endMs, ',')}
                          key={`${cue.id}-e-${cue.endMs}`}
                          onBlur={(e) => {
                            const parsed = parseTimecode(e.currentTarget.value)
                            if (parsed === null) {
                              e.currentTarget.value = formatTimecode(cue.endMs, ',')
                              return
                            }
                            const nextEnd = Math.max(cue.startMs + 200, parsed)
                            e.currentTarget.value = formatTimecode(nextEnd, ',')
                            updateCue(cue.id, {
                              endMs: nextEnd,
                            })
                          }}
                          className="w-full pt-mono text-xs"
                        />
                      </ToolField>
                    </div>

                    <div className="sm:col-span-8">
                      <ToolTextarea
                        rows={3}
                        value={cue.text}
                        onChange={(e) => updateCue(cue.id, { text: e.target.value })}
                        className="h-full min-h-[82px] w-full text-sm leading-relaxed"
                      />
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </ToolPanel>
    </div>
  )
}
