import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Download,
  Film,
  Image as ImageIcon,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SkipBack,
  SkipForward,
  Sparkles,
  Trash2,
  Upload,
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
} from '#/components/ui/Primitives'
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type ExportFormat = 'youtube' | 'vtt' | 'ffmetadata' | 'podlove'

interface ChapterItem {
  id: string
  timeSec: number
  title: string
  note: string
  thumbDataUrl?: string
}

interface VideoInfo {
  name: string
  size: number
  width: number
  height: number
  duration: number
}

const SEGMENT_COLORS = [
  '#f5326f',
  '#8457ea',
  '#10a8cb',
  '#22c55e',
  '#f59e0b',
  '#ef4444',
  '#06b6d4',
  '#a855f7',
]

function uid(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}

function formatTimestamp(sec: number, forceHours = false): string {
  const s = Math.max(0, Math.floor(sec))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const r = s % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  if (h > 0 || forceHours) return `${pad(h)}:${pad(m)}:${pad(r)}`
  return `${pad(m)}:${pad(r)}`
}

function formatVttTime(sec: number): string {
  const safe = Number.isFinite(sec) && sec > 0 ? sec : 0
  const totalMs = Math.round(safe * 1000)
  const ms = totalMs % 1000
  const totalSec = Math.floor(totalMs / 1000)
  const h = Math.floor(totalSec / 3600)
  const m = Math.floor((totalSec % 3600) / 60)
  const s = totalSec % 60
  const pad = (n: number, w = 2) => String(n).padStart(w, '0')
  return `${pad(h)}:${pad(m)}:${pad(s)}.${pad(ms, 3)}`
}

function parseTimeString(raw: string): number | null {
  const trimmed = raw.trim()
  if (!trimmed) return null
  const rawParts = trimmed.split(':')
  if (rawParts.length > 3 || rawParts.some((p) => p.trim() === '')) return null
  const parts = rawParts.map((p) => Number(p))
  if (parts.some((n) => !Number.isFinite(n) || n < 0)) return null
  if (parts.length === 2) return parts[0] * 60 + parts[1]
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2]
  if (parts.length === 1) return parts[0]
  return null
}

function formatDurationShort(sec: number): string {
  const s = Math.max(0, Math.round(sec))
  if (s < 60) return `${s}s`
  const m = Math.floor(s / 60)
  const r = s % 60
  if (m < 60) return r > 0 ? `${m}m ${r}s` : `${m}m`
  const h = Math.floor(m / 60)
  const rm = m % 60
  return `${h}h ${rm}m`
}

function escapeFfmeta(val: string): string {
  return val.replace(/([=;#\\\n])/g, '\\$1')
}

function parseImportedChapters(raw: string): ChapterItem[] {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
  const out: ChapterItem[] = []

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    if (line === 'WEBVTT' || /^\d+$/.test(line)) continue
    // VTT cue line: 00:00:00.000 --> 00:01:20.000
    const vttMatch = line.match(/^(\d{1,2}:\d{2}(?::\d{2})?(?:\.\d{1,3})?)\s*-->/)
    if (vttMatch) {
      const t = parseTimeString(vttMatch[1])
      const nextTitle = lines[i + 1] && !lines[i + 1].includes('-->') ? lines[i + 1] : ''
      if (t !== null && nextTitle) {
        out.push({ id: uid(), timeSec: Math.round(t * 10) / 10, title: nextTitle, note: '' })
        i++
      }
      continue
    }
    // Standard YouTube / podcast line: "01:23 - Chapter title" or "[01:23] Chapter title"
    const ytMatch = line.match(/^\[?(\d{1,2}:\d{2}(?::\d{2})?)\]?\s*[-–—|]?\s*(.+)$/)
    if (ytMatch) {
      const t = parseTimeString(ytMatch[1])
      if (t !== null) {
        out.push({
          id: uid(),
          timeSec: Math.round(t * 10) / 10,
          title: ytMatch[2].trim(),
          note: '',
        })
      }
    }
  }
  return out.sort((a, b) => a.timeSec - b.timeSec)
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1500)
}

const DEFAULT_CHAPTERS: Record<LocaleId, ChapterItem[]> = {
  en: [
    { id: 'c1', timeSec: 0, title: 'Hook & What We Are Building', note: 'Show finished result first' },
    { id: 'c2', timeSec: 42, title: 'Architecture & Local-First Setup', note: 'Explain zero-upload workflow' },
    { id: 'c3', timeSec: 158, title: 'Live Demo & Edge-Case Benchmarks', note: 'Side-by-side latency test' },
    { id: 'c4', timeSec: 315, title: 'Key Takeaways & Next Steps', note: 'Summary + links in description' },
  ],
  'zh-CN': [
    { id: 'c1', timeSec: 0, title: '开场亮点与最终效果预览', note: '先展示核心成果' },
    { id: 'c2', timeSec: 42, title: '架构拆解与纯本地环境准备', note: '介绍零上传工作流' },
    { id: 'c3', timeSec: 158, title: '完整实操演示与边界测试', note: '对比关键指标与耗时' },
    { id: 'c4', timeSec: 315, title: '总结复盘与后续资源清单', note: '提炼 3 个行动要点' },
  ],
  ja: [
    { id: 'c1', timeSec: 0, title: 'オープニング＆完成イメージ', note: '最初にゴールを共有' },
    { id: 'c2', timeSec: 42, title: '設計構成とローカル環境セットアップ', note: '完全ブラウザ完結の流れ' },
    { id: 'c3', timeSec: 158, title: 'ライブデモ＆境界ケース検証', note: '処理速度の比較' },
    { id: 'c4', timeSec: 315, title: 'まとめ＆次のステップ', note: '概要欄リンク案内' },
  ],
}

const COPY: Record<
  LocaleId,
  {
    playerEyebrow: string
    playerTitle: string
    uploadBtn: string
    dropHint: string
    demoTimelineNote: string
    markHere: string
    captureAll: string
    capturing: string
    exportStoryboard: string
    speedLabel: string
    durationLabel: string
    demoDurationInput: string
    chaptersEyebrow: string
    chaptersTitle: string
    addRow: string
    sortBtn: string
    importToggle: string
    importApply: string
    importPlaceholder: string
    timeCol: string
    titleCol: string
    noteCol: string
    captureFrame: string
    seekBtn: string
    lintEyebrow: string
    lintTitle: string
    lintPass: string
    lintStartZero: string
    lintMinThree: string
    lintMinTenSec: string
    lintEmptyTitle: string
    exportEyebrow: string
    exportTitle: string
    fmtYoutube: string
    fmtVtt: string
    fmtFfmeta: string
    fmtPodlove: string
    downloadFile: string
    ffmpegCmdHint: string
    statChapters: string
    statAvgLen: string
    statShortest: string
    statCompliance: string
    readyStatus: string
    needsFixStatus: string
    storyboardTitle: string
    resetSample: string
    kbdHint: string
    noVideoThumbNote: string
  }
> = {
  en: {
    playerEyebrow: 'Video Stage & Chapter Scrubber',
    playerTitle: 'Local Video Preview & Timeline',
    uploadBtn: 'Load Local Video',
    dropHint: 'Drop MP4 / WebM / MOV here — 100% local in your browser, zero uploads. Or edit chapters directly on the timeline below without a video file.',
    demoTimelineNote: 'Timeline-only mode (load a video anytime to scrub frames & auto-capture thumbnails)',
    markHere: 'Mark Chapter Here (M)',
    captureAll: 'Capture All Thumbnails',
    capturing: 'Capturing frames…',
    exportStoryboard: 'Download Storyboard PNG',
    speedLabel: 'Playback Speed',
    durationLabel: 'Timeline Duration',
    demoDurationInput: 'Timeline Total (sec)',
    chaptersEyebrow: 'Chapter Cue Sheet',
    chaptersTitle: 'Editable Chapter List',
    addRow: 'Add Chapter',
    sortBtn: 'Sort by Time',
    importToggle: 'Import Timestamps / VTT',
    importApply: 'Parse & Replace',
    importPlaceholder: 'Paste YouTube timestamps or WebVTT chapters:\n00:00 Intro\n01:15 Core Workflow\n04:30 Q&A',
    timeCol: 'Time',
    titleCol: 'Chapter Title',
    noteCol: 'Note / Cue',
    captureFrame: 'Snap',
    seekBtn: 'Seek',
    lintEyebrow: 'Platform Checks',
    lintTitle: 'YouTube & Bilibili Chapter Linter',
    lintPass: 'All YouTube chapter rules satisfied — ready to paste into your description.',
    lintStartZero: 'First chapter must start at 00:00.',
    lintMinThree: 'YouTube requires at least 3 chapters to activate the timeline scrubber.',
    lintMinTenSec: 'One or more chapters are shorter than 10 seconds:',
    lintEmptyTitle: 'Every chapter needs a non-empty title.',
    exportEyebrow: 'Multi-Format Output',
    exportTitle: 'Export Timestamps, WebVTT, FFmpeg & JSON',
    fmtYoutube: 'YouTube / Bilibili',
    fmtVtt: 'WebVTT (.vtt)',
    fmtFfmeta: 'FFmpeg FFMETADATA1',
    fmtPodlove: 'Podlove / Podcast JSON',
    downloadFile: 'Download File',
    ffmpegCmdHint: 'Embed chapters losslessly with FFmpeg:',
    statChapters: 'Chapters',
    statAvgLen: 'Avg Length',
    statShortest: 'Shortest',
    statCompliance: 'YouTube Lint',
    readyStatus: 'READY',
    needsFixStatus: 'CHECK',
    storyboardTitle: 'VIDEO CHAPTER STORYBOARD',
    resetSample: 'Load Sample',
    kbdHint: 'Shortcuts: Space play/pause · M mark chapter · ←/→ ±1s',
    noVideoThumbNote: 'Load a video to capture real frame thumbnails (storyboard PNG still works with sleek timecode cards).',
  },
  'zh-CN': {
    playerEyebrow: '视频预览与章节时间轴',
    playerTitle: '本地视频打点 & 缩略图采集',
    uploadBtn: '选择本地视频',
    dropHint: '拖拽 MP4 / WebM / MOV 到此处（100% 浏览器本地处理，零上传）；也可不传视频，直接规划时间轴并导出各类章节文件。',
    demoTimelineNote: '纯时间轴规划模式（随时加载本地视频即可逐帧打点并自动截取各章节画面缩略图）',
    markHere: '在当前时间打点 (M)',
    captureAll: '一键截取全部章节封面',
    capturing: '正在逐帧截取…',
    exportStoryboard: '导出章节分镜卡 PNG',
    speedLabel: '播放倍速',
    durationLabel: '视频总时长',
    demoDurationInput: '规划总时长（秒）',
    chaptersEyebrow: '章节清单',
    chaptersTitle: '章节时间点与备注编辑',
    addRow: '新增章节',
    sortBtn: '按时间排序',
    importToggle: '导入已有时间戳 / VTT',
    importApply: '解析并载入',
    importPlaceholder: '粘贴 YouTube / B站 时间戳或 WebVTT 字幕：\n00:00 开场介绍\n01:15 核心演示\n04:30 总结答疑',
    timeCol: '时间点',
    titleCol: '章节标题',
    noteCol: '备注 / 提示',
    captureFrame: '截帧',
    seekBtn: '定位',
    lintEyebrow: '平台规范校验',
    lintTitle: 'YouTube / B站 章节规范检查',
    lintPass: '已满足全部 YouTube 章节规则，可直接复制到视频简介中生效。',
    lintStartZero: '首个章节必须从 00:00 开始。',
    lintMinThree: 'YouTube 要求至少包含 3 个章节才会激活进度条分段。',
    lintMinTenSec: '存在时长短于 10 秒的章节：',
    lintEmptyTitle: '所有章节都必须填写非空标题。',
    exportEyebrow: '多格式交付',
    exportTitle: '导出简介时间戳、WebVTT、FFmpeg 与 JSON',
    fmtYoutube: 'YouTube / B站简介',
    fmtVtt: 'WebVTT (.vtt)',
    fmtFfmeta: 'FFmpeg FFMETADATA1',
    fmtPodlove: '播客 Podlove JSON',
    downloadFile: '下载文件',
    ffmpegCmdHint: '使用 FFmpeg 无损写入 MP4/MKV 章节元数据：',
    statChapters: '章节总数',
    statAvgLen: '平均章节时长',
    statShortest: '最短章节',
    statCompliance: '规范校验',
    readyStatus: '通过',
    needsFixStatus: '待修复',
    storyboardTitle: '视频章节分镜索引卡',
    resetSample: '恢复示例',
    kbdHint: '快捷键：Space 播放/暂停 · M 当前处打点 · ←/→ 微调 1 秒',
    noVideoThumbNote: '加载本地视频后可自动截取真实画面帧；未加载视频时也可直接导出高颜值时间码分镜卡 PNG。',
  },
  ja: {
    playerEyebrow: 'ビデオステージ＆チャプタータイムライン',
    playerTitle: 'ローカル動画プレビュー＆チャプター打点',
    uploadBtn: 'ローカル動画を選択',
    dropHint: 'MP4 / WebM / MOV をドロップ（完全ローカル処理・アップロード不要）。動画なしでもタイムライン作成・各種出力が可能です。',
    demoTimelineNote: 'タイムライン単体モード（動画を読み込むとフレーム確認と各チャプターのサムネイル自動取得に対応）',
    markHere: '現在位置にチャプター追加 (M)',
    captureAll: '全チャプターのサムネイルを一括取得',
    capturing: 'フレーム取得中…',
    exportStoryboard: 'ストーリーボード PNG 保存',
    speedLabel: '再生速度',
    durationLabel: '動画尺',
    demoDurationInput: '総尺（秒）',
    chaptersEyebrow: 'チャプターキューシート',
    chaptersTitle: 'チャプター編集リスト',
    addRow: 'チャプター追加',
    sortBtn: '時刻順に並べ替え',
    importToggle: 'タイムスタンプ / VTT を取込',
    importApply: '解析して反映',
    importPlaceholder: 'YouTube タイムスタンプまたは WebVTT を貼り付け:\n00:00 イントロ\n01:15 本編デモ\n04:30 まとめ',
    timeCol: '時刻',
    titleCol: 'チャプタータイトル',
    noteCol: 'メモ',
    captureFrame: '撮影',
    seekBtn: '移動',
    lintEyebrow: 'プラットフォーム規則チェック',
    lintTitle: 'YouTube チャプター仕様チェック',
    lintPass: 'YouTube チャプター要件をすべて満たしています。概要欄へそのまま貼り付け可能です。',
    lintStartZero: '最初のチャプターは 00:00 から始める必要があります。',
    lintMinThree: 'YouTube でチャプターバーを有効にするには 3 件以上必要です。',
    lintMinTenSec: '10 秒未満のチャプターがあります：',
    lintEmptyTitle: 'すべてのチャプターにタイトルを入力してください。',
    exportEyebrow: 'マルチフォーマット出力',
    exportTitle: 'タイムスタンプ・WebVTT・FFmpeg・JSON 出力',
    fmtYoutube: 'YouTube 概要欄',
    fmtVtt: 'WebVTT (.vtt)',
    fmtFfmeta: 'FFmpeg FFMETADATA1',
    fmtPodlove: 'Podlove / Podcast JSON',
    downloadFile: 'ファイル保存',
    ffmpegCmdHint: 'FFmpeg で無劣化のままチャプターを埋め込むコマンド：',
    statChapters: 'チャプター数',
    statAvgLen: '平均長さ',
    statShortest: '最短チャプター',
    statCompliance: '仕様チェック',
    readyStatus: '適合',
    needsFixStatus: '要確認',
    storyboardTitle: 'VIDEO CHAPTER STORYBOARD',
    resetSample: 'サンプル復元',
    kbdHint: 'ショートカット：Space 再生/停止 · M 打点 · ←/→ ±1秒',
    noVideoThumbNote: '動画を読み込むと実フレームのサムネイルを取得できます（動画なしでもタイムコードカード PNG を出力可能）。',
  },
}

function ChapterTimestampInput({
  timeSec,
  forceHours,
  ariaLabel,
  onCommit,
}: {
  timeSec: number
  forceHours: boolean
  ariaLabel: string
  onCommit: (nextSec: number) => void
}) {
  const formatted = formatTimestamp(timeSec, forceHours)
  const [draft, setDraft] = useState(formatted)
  const [focused, setFocused] = useState(false)
  const skipBlurCommitRef = useRef(false)

  useEffect(() => {
    if (!focused) {
      setDraft(formatted)
    }
  }, [formatted, focused])

  const commit = () => {
    const parsed = parseTimeString(draft)
    if (parsed !== null) {
      onCommit(parsed)
      setDraft(formatTimestamp(parsed, forceHours))
    } else {
      setDraft(formatted)
    }
  }

  return (
    <ToolInput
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
      aria-label={ariaLabel}
      className="pt-mono py-1.5 text-xs"
    />
  )
}

export function VideoChapterMarkerTool() {
  const { locale } = useI18n()
  const copy = useLocalizedCopy(COPY)
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const [videoUrl, setVideoUrl] = useState<string | null>(null)
  const [videoInfo, setVideoInfo] = useState<VideoInfo | null>(null)
  const [demoDuration, setDemoDuration] = useState(420)
  const [currentTime, setCurrentTime] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false)
  const [playbackRate, setPlaybackRate] = useState(1)
  const [chapters, setChapters] = useState<ChapterItem[]>(() => DEFAULT_CHAPTERS[locale])
  const [exportFormat, setExportFormat] = useState<ExportFormat>('youtube')
  const [showImport, setShowImport] = useState(false)
  const [importText, setImportText] = useState('')
  const [isCapturingAll, setIsCapturingAll] = useState(false)

  useEffect(() => {
    return () => {
      if (videoUrl) URL.revokeObjectURL(videoUrl)
    }
  }, [videoUrl])

  const totalDuration = videoInfo?.duration ? Math.max(1, videoInfo.duration) : Math.max(30, demoDuration)

  const sortedChapters = useMemo(
    () => [...chapters].sort((a, b) => a.timeSec - b.timeSec),
    [chapters],
  )

  const segments = useMemo(() => {
    return sortedChapters.map((ch, idx) => {
      const nextTime = idx < sortedChapters.length - 1 ? sortedChapters[idx + 1].timeSec : totalDuration
      const durationSec = Math.max(0, nextTime - ch.timeSec)
      return {
        ...ch,
        endSec: Math.max(ch.timeSec, nextTime),
        durationSec,
        color: SEGMENT_COLORS[idx % SEGMENT_COLORS.length],
      }
    })
  }, [sortedChapters, totalDuration])

  const lintIssues = useMemo(() => {
    const issues: string[] = []
    if (sortedChapters.length === 0 || sortedChapters[0].timeSec !== 0) {
      issues.push(copy.lintStartZero)
    }
    if (sortedChapters.length < 3) {
      issues.push(copy.lintMinThree)
    }
    const tooShort = segments.filter((s) => s.durationSec < 10)
    if (tooShort.length > 0) {
      issues.push(
        `${copy.lintMinTenSec} ${tooShort.map((s) => `${formatTimestamp(s.timeSec)} (${Math.round(s.durationSec)}s)`).join(', ')}`,
      )
    }
    if (sortedChapters.some((c) => !c.title.trim())) {
      issues.push(copy.lintEmptyTitle)
    }
    return issues
  }, [sortedChapters, segments, copy])

  const loadVideoFile = useCallback((file: File | null | undefined) => {
    if (!file) return
    const nextUrl = URL.createObjectURL(file)
    setVideoUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev)
      return nextUrl
    })
    setVideoInfo({
      name: file.name,
      size: file.size,
      width: 0,
      height: 0,
      duration: 0,
    })
    setCurrentTime(0)
    setIsPlaying(false)
  }, [])

  const captureCurrentVideoFrame = useCallback((): string | undefined => {
    const video = videoRef.current
    if (!video || !video.videoWidth || !video.videoHeight) return undefined
    const targetW = 320
    const targetH = Math.max(120, Math.round((targetW * video.videoHeight) / video.videoWidth))
    const canvas = document.createElement('canvas')
    canvas.width = targetW
    canvas.height = targetH
    const ctx = canvas.getContext('2d')
    if (!ctx) return undefined
    ctx.drawImage(video, 0, 0, targetW, targetH)
    return canvas.toDataURL('image/jpeg', 0.84)
  }, [])

  const seekTo = useCallback(
    (timeSec: number) => {
      const clamped = Math.max(0, Math.min(totalDuration, timeSec))
      setCurrentTime(clamped)
      if (videoRef.current) {
        videoRef.current.currentTime = clamped
      }
    },
    [totalDuration],
  )

  const addChapterAt = useCallback(
    (timeSec: number) => {
      const rounded = Math.max(0, Math.round(timeSec))
      const thumb = captureCurrentVideoFrame()
      setChapters((prev) => [
        ...prev,
        {
          id: uid(),
          timeSec: rounded,
          title: `Chapter ${prev.length + 1}`,
          note: '',
          thumbDataUrl: thumb,
        },
      ])
    },
    [captureCurrentVideoFrame],
  )

  const togglePlay = useCallback(() => {
    const video = videoRef.current
    if (!video) return
    if (video.paused) {
      void video.play()
    } else {
      video.pause()
    }
  }, [])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      if (e.code === 'Space' && videoRef.current) {
        e.preventDefault()
        togglePlay()
      } else if (e.key.toLowerCase() === 'm') {
        e.preventDefault()
        addChapterAt(currentTime)
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        seekTo(currentTime - 1)
      } else if (e.key === 'ArrowRight') {
        e.preventDefault()
        seekTo(currentTime + 1)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [addChapterAt, currentTime, seekTo, togglePlay])

  const captureChapterThumbnail = useCallback(
    async (chapterId: string, timeSec: number) => {
      const video = videoRef.current
      if (!video || !video.videoWidth) return
      const wasPlaying = !video.paused
      video.pause()
      const maxTarget = Math.max(0, totalDuration - 0.05)
      const target = Math.max(0, Math.min(maxTarget, timeSec))
      const alreadyAtTarget = Math.abs(video.currentTime - target) < 0.01
      if (!(alreadyAtTarget && video.readyState >= 2)) {
        await new Promise<void>((resolve) => {
          let done = false
          const finish = () => {
            if (done) return
            done = true
            window.clearTimeout(timer)
            video.removeEventListener('seeked', finish)
            video.removeEventListener('loadeddata', finish)
            video.removeEventListener('error', finish)
            resolve()
          }
          const timer = window.setTimeout(finish, 3000)
          video.addEventListener('seeked', finish, { once: true })
          if (alreadyAtTarget) {
            video.addEventListener('loadeddata', finish, { once: true })
          }
          video.addEventListener('error', finish, { once: true })
          video.currentTime = target
        })
      }
      const thumb = captureCurrentVideoFrame()
      if (thumb) {
        setChapters((prev) => prev.map((c) => (c.id === chapterId ? { ...c, thumbDataUrl: thumb } : c)))
      }
      if (wasPlaying) void video.play()
    },
    [captureCurrentVideoFrame, totalDuration],
  )

  const captureAllThumbnails = useCallback(async () => {
    const video = videoRef.current
    if (!video || !video.videoWidth || isCapturingAll) return
    setIsCapturingAll(true)
    const prevTime = video.currentTime
    video.pause()
    try {
      for (const ch of sortedChapters) {
        await captureChapterThumbnail(ch.id, ch.timeSec)
      }
      video.currentTime = prevTime
      setCurrentTime(prevTime)
    } finally {
      setIsCapturingAll(false)
    }
  }, [captureChapterThumbnail, isCapturingAll, sortedChapters])

  const exportText = useMemo(() => {
    const forceHours = totalDuration >= 3600
    if (exportFormat === 'youtube') {
      return segments
        .map((s) => `${formatTimestamp(s.timeSec, forceHours)} ${s.title.trim() || 'Untitled'}`)
        .join('\n')
    }
    if (exportFormat === 'vtt') {
      const blocks = segments.map(
        (s, idx) =>
          `${idx + 1}\n${formatVttTime(s.timeSec)} --> ${formatVttTime(s.endSec)}\n${s.title.trim() || 'Untitled'}`,
      )
      return `WEBVTT\n\n${blocks.join('\n\n')}\n`
    }
    if (exportFormat === 'ffmetadata') {
      const blocks = segments.map((s) => {
        const startMs = Math.round(s.timeSec * 1000)
        const endMs = Math.round(s.endSec * 1000)
        return `[CHAPTER]\nTIMEBASE=1/1000\nSTART=${startMs}\nEND=${endMs}\ntitle=${escapeFfmeta(s.title.trim() || 'Untitled')}`
      })
      return `;FFMETADATA1\n\n${blocks.join('\n\n')}\n`
    }
    return JSON.stringify(
      {
        version: '1.2.0',
        chapters: segments.map((s) => ({
          startTime: Math.round(s.timeSec * 100) / 100,
          title: s.title.trim() || 'Untitled',
          ...(s.note.trim() ? { note: s.note.trim() } : {}),
        })),
      },
      null,
      2,
    )
  }, [exportFormat, segments, totalDuration])

  const handleDownloadExport = () => {
    const meta: Record<ExportFormat, { filename: string; mime: string }> = {
      youtube: { filename: 'youtube-chapters.txt', mime: 'text/plain;charset=utf-8' },
      vtt: { filename: 'chapters.vtt', mime: 'text/vtt;charset=utf-8' },
      ffmetadata: { filename: 'chapters-ffmetadata.txt', mime: 'text/plain;charset=utf-8' },
      podlove: { filename: 'chapters.json', mime: 'application/json;charset=utf-8' },
    }
    const target = meta[exportFormat]
    downloadBlob(new Blob([exportText], { type: target.mime }), target.filename)
  }

  const exportStoryboardPng = async () => {
    const cols = Math.min(3, Math.max(1, segments.length))
    const rows = Math.ceil(segments.length / cols)
    const cardW = 360
    const cardH = 264
    const gap = 20
    const pad = 32
    const headerH = 84

    const canvas = document.createElement('canvas')
    canvas.width = pad * 2 + cols * cardW + (cols - 1) * gap
    canvas.height = pad * 2 + headerH + rows * cardH + Math.max(0, rows - 1) * gap
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    ctx.fillStyle = '#0f1014'
    ctx.fillRect(0, 0, canvas.width, canvas.height)

    // Header
    ctx.fillStyle = '#f5f5f7'
    ctx.font = '700 24px system-ui, -apple-system, sans-serif'
    ctx.fillText(copy.storyboardTitle, pad, pad + 30)
    ctx.fillStyle = '#9ca3af'
    ctx.font = '500 13px ui-monospace, SFMono-Regular, monospace'
    const subtitle = `${videoInfo?.name || 'Timeline Cue Sheet'} · ${segments.length} chapters · ${formatTimestamp(totalDuration, totalDuration >= 3600)}`
    ctx.fillText(subtitle, pad, pad + 56)

    // Load thumbnails if present
    const loadedImgs = await Promise.all(
      segments.map(
        (s) =>
          new Promise<HTMLImageElement | null>((resolve) => {
            if (!s.thumbDataUrl) return resolve(null)
            const img = new Image()
            img.onload = () => resolve(img)
            img.onerror = () => resolve(null)
            img.src = s.thumbDataUrl
          }),
      ),
    )

    segments.forEach((seg, idx) => {
      const col = idx % cols
      const row = Math.floor(idx / cols)
      const x = pad + col * (cardW + gap)
      const y = pad + headerH + row * (cardH + gap)

      // Card container
      ctx.fillStyle = '#181920'
      ctx.strokeStyle = '#2d2f3a'
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.roundRect(x, y, cardW, cardH, 12)
      ctx.fill()
      ctx.stroke()

      // Thumbnail area
      const thumbH = 168
      const img = loadedImgs[idx]
      ctx.save()
      ctx.beginPath()
      ctx.roundRect(x + 1, y + 1, cardW - 2, thumbH, [11, 11, 0, 0])
      ctx.clip()
      if (img) {
        const scale = Math.max((cardW - 2) / img.width, thumbH / img.height)
        const dw = img.width * scale
        const dh = img.height * scale
        ctx.drawImage(img, x + (cardW - dw) / 2, y + (thumbH - dh) / 2, dw, dh)
      } else {
        const grad = ctx.createLinearGradient(x, y, x + cardW, y + thumbH)
        grad.addColorStop(0, `${seg.color}44`)
        grad.addColorStop(1, '#111218')
        ctx.fillStyle = grad
        ctx.fillRect(x, y, cardW, thumbH)
        ctx.fillStyle = '#f5f5f7'
        ctx.font = '700 32px ui-monospace, SFMono-Regular, monospace'
        ctx.fillText(formatTimestamp(seg.timeSec, totalDuration >= 3600), x + 20, y + 98)
      }
      ctx.restore()

      // Colored pill badge
      ctx.fillStyle = seg.color
      ctx.beginPath()
      ctx.roundRect(x + 12, y + 12, 74, 24, 999)
      ctx.fill()
      ctx.fillStyle = '#ffffff'
      ctx.font = '700 12px ui-monospace, SFMono-Regular, monospace'
      ctx.fillText(formatTimestamp(seg.timeSec, totalDuration >= 3600), x + 22, y + 28)

      // Duration pill
      ctx.fillStyle = 'rgba(0,0,0,0.68)'
      ctx.beginPath()
      ctx.roundRect(x + cardW - 78, y + 12, 66, 24, 999)
      ctx.fill()
      ctx.fillStyle = '#e5e7eb'
      ctx.font = '600 11px ui-monospace, SFMono-Regular, monospace'
      ctx.fillText(formatDurationShort(seg.durationSec), x + cardW - 66, y + 28)

      // Chapter title & note
      ctx.fillStyle = '#f5f5f7'
      ctx.font = '700 15px system-ui, -apple-system, sans-serif'
      const titleText = `${String(idx + 1).padStart(2, '0')}. ${seg.title.trim() || 'Untitled'}`
      ctx.fillText(titleText.slice(0, 34), x + 14, y + thumbH + 30)

      ctx.fillStyle = '#9ca3af'
      ctx.font = '400 12px system-ui, -apple-system, sans-serif'
      const subText = seg.note.trim() || `${formatTimestamp(seg.timeSec)} → ${formatTimestamp(seg.endSec)}`
      ctx.fillText(subText.slice(0, 44), x + 14, y + thumbH + 54)
    })

    canvas.toBlob((blob) => {
      if (blob) downloadBlob(blob, 'video-chapters-storyboard.png')
    }, 'image/png')
  }

  const avgLen = segments.length > 0 ? totalDuration / segments.length : 0
  const shortestLen =
    segments.length > 0 ? Math.min(...segments.map((s) => s.durationSec)) : 0

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label={copy.statChapters} value={segments.length} />
        <StatTile label={copy.statAvgLen} value={formatDurationShort(avgLen)} />
        <StatTile label={copy.statShortest} value={formatDurationShort(shortestLen)} />
        <StatTile
          label={copy.statCompliance}
          value={lintIssues.length === 0 ? copy.readyStatus : copy.needsFixStatus}
          sub={lintIssues.length === 0 ? '0 issues' : `${lintIssues.length} warning(s)`}
        />
      </div>

      <ToolPanel
        eyebrow={copy.playerEyebrow}
        title={copy.playerTitle}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="video/*"
              className="hidden"
              onChange={(e) => loadVideoFile(e.target.files?.[0])}
            />
            <ToolButton variant="primary" size="sm" onClick={() => fileInputRef.current?.click()}>
              <Upload className="h-3.5 w-3.5" />
              {copy.uploadBtn}
            </ToolButton>
            <ToolButton variant="secondary" size="sm" onClick={exportStoryboardPng}>
              <ImageIcon className="h-3.5 w-3.5" />
              {copy.exportStoryboard}
            </ToolButton>
          </div>
        }
      >
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault()
            loadVideoFile(e.dataTransfer.files?.[0])
          }}
          className="space-y-4"
        >
          {videoUrl ? (
            <div className="overflow-hidden rounded-xl border border-[var(--pt-border)] bg-black">
              <video
                ref={videoRef}
                src={videoUrl}
                className="mx-auto max-h-[380px] w-full object-contain"
                onLoadedMetadata={(e) => {
                  const v = e.currentTarget
                  setVideoInfo((prev) => ({
                    name: prev?.name || 'video',
                    size: prev?.size || 0,
                    width: v.videoWidth,
                    height: v.videoHeight,
                    duration: v.duration || 0,
                  }))
                  v.playbackRate = playbackRate
                }}
                onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
                playsInline
              />
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--pt-border-strong)] bg-[var(--pt-surface-alt)] px-4 py-7 text-center">
              <Film className="h-7 w-7 text-[var(--pt-accent)]" />
              <p className="max-w-xl text-xs text-[var(--pt-ink-soft)]">{copy.dropHint}</p>
              <div className="mt-1 flex flex-wrap items-center justify-center gap-3">
                <label className="flex items-center gap-2 text-xs text-[var(--pt-ink-muted)]">
                  <span>{copy.demoDurationInput}</span>
                  <ToolInput
                    type="number"
                    min={30}
                    max={36000}
                    value={demoDuration}
                    onChange={(e) => setDemoDuration(Math.max(30, Number(e.target.value) || 60))}
                    className="w-24 py-1 text-xs"
                  />
                </label>
                <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                  ({formatTimestamp(totalDuration, totalDuration >= 3600)})
                </span>
              </div>
            </div>
          )}

          {/* Transport controls & Scrubber */}
          <div className="space-y-3 rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {videoUrl && (
                  <ToolButton variant="primary" size="sm" onClick={togglePlay}>
                    {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  </ToolButton>
                )}
                <ToolButton variant="ghost" size="sm" onClick={() => seekTo(currentTime - 5)}>
                  <SkipBack className="h-3.5 w-3.5" /> -5s
                </ToolButton>
                <ToolButton variant="ghost" size="sm" onClick={() => seekTo(currentTime - 1)}>
                  -1s
                </ToolButton>
                <ToolButton variant="ghost" size="sm" onClick={() => seekTo(currentTime + 1)}>
                  +1s
                </ToolButton>
                <ToolButton variant="ghost" size="sm" onClick={() => seekTo(currentTime + 5)}>
                  +5s <SkipForward className="h-3.5 w-3.5" />
                </ToolButton>
                <span className="pt-mono ml-1 rounded-md border border-[var(--pt-border)] bg-[var(--pt-surface)] px-2.5 py-1 text-xs font-bold text-[var(--pt-ink)]">
                  {formatTimestamp(currentTime, totalDuration >= 3600)} /{' '}
                  {formatTimestamp(totalDuration, totalDuration >= 3600)}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {videoUrl && (
                  <ToolSelect
                    value={String(playbackRate)}
                    onChange={(e) => {
                      const next = Number(e.target.value)
                      setPlaybackRate(next)
                      if (videoRef.current) videoRef.current.playbackRate = next
                    }}
                    aria-label={copy.speedLabel}
                    className="py-1 text-xs"
                  >
                    <option value="0.5">0.5x</option>
                    <option value="1">1.0x</option>
                    <option value="1.5">1.5x</option>
                    <option value="2">2.0x</option>
                  </ToolSelect>
                )}
                <ToolButton variant="primary" size="sm" onClick={() => addChapterAt(currentTime)}>
                  <Plus className="h-3.5 w-3.5" />
                  {copy.markHere}
                </ToolButton>
                {videoUrl && (
                  <ToolButton
                    variant="secondary"
                    size="sm"
                    disabled={isCapturingAll}
                    onClick={captureAllThumbnails}
                  >
                    <Camera className="h-3.5 w-3.5" />
                    {isCapturingAll ? copy.capturing : copy.captureAll}
                  </ToolButton>
                )}
              </div>
            </div>

            {/* Proportional Chapter Timeline Bar */}
            <div className="space-y-1.5">
              <input
                type="range"
                min={0}
                max={totalDuration}
                step={0.1}
                value={Math.min(currentTime, totalDuration)}
                onChange={(e) => seekTo(Number(e.target.value))}
                className="w-full accent-[var(--pt-accent)]"
              />
              <div className="relative flex h-8 w-full overflow-hidden rounded-lg border border-[var(--pt-border)] bg-[var(--pt-surface)]">
                {segments.map((seg) => {
                  const pct = totalDuration > 0 ? (seg.durationSec / totalDuration) * 100 : 0
                  return (
                    <button
                      key={seg.id}
                      type="button"
                      onClick={() => seekTo(seg.timeSec)}
                      title={`${formatTimestamp(seg.timeSec)} — ${seg.title} (${formatDurationShort(seg.durationSec)})`}
                      style={{
                        width: `${Math.max(2, pct)}%`,
                        backgroundColor: `${seg.color}33`,
                        borderRight: '1px solid var(--pt-border)',
                      }}
                      className="group relative flex h-full cursor-pointer items-center overflow-hidden px-1.5 text-left transition-opacity hover:opacity-90"
                    >
                      <span
                        className="mr-1 inline-block h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: seg.color }}
                      />
                      <span className="truncate text-[0.75rem] font-semibold text-[var(--pt-ink)]">
                        {seg.title || formatTimestamp(seg.timeSec)}
                      </span>
                    </button>
                  )
                })}
                {/* Playhead needle */}
                <div
                  className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-[var(--pt-accent)] shadow"
                  style={{ left: `${Math.min(100, (currentTime / totalDuration) * 100)}%` }}
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--pt-ink-muted)]">
                <span>{videoUrl ? copy.kbdHint : copy.demoTimelineNote}</span>
                {!videoUrl && <span>{copy.noVideoThumbNote}</span>}
              </div>
            </div>
          </div>
        </div>
      </ToolPanel>

      {/* Chapter Editor Table */}
      <ToolPanel
        eyebrow={copy.chaptersEyebrow}
        title={copy.chaptersTitle}
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            <ToolButton variant="ghost" size="sm" onClick={() => setShowImport((v) => !v)}>
              {copy.importToggle}
            </ToolButton>
            <ToolButton
              variant="ghost"
              size="sm"
              onClick={() => setChapters((prev) => [...prev].sort((a, b) => a.timeSec - b.timeSec))}
            >
              {copy.sortBtn}
            </ToolButton>
            <ToolButton
              variant="ghost"
              size="sm"
              onClick={() => setChapters(DEFAULT_CHAPTERS[locale])}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {copy.resetSample}
            </ToolButton>
            <ToolButton
              variant="primary"
              size="sm"
              onClick={() => {
                const lastTime =
                  sortedChapters.length > 0
                    ? sortedChapters[sortedChapters.length - 1].timeSec + 30
                    : 0
                addChapterAt(Math.min(totalDuration - 5, lastTime))
              }}
            >
              <Plus className="h-3.5 w-3.5" />
              {copy.addRow}
            </ToolButton>
          </div>
        }
      >
        {showImport && (
          <div className="mb-4 space-y-2 rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3">
            <ToolTextarea
              rows={4}
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder={copy.importPlaceholder}
              className="pt-mono text-xs"
            />
            <div className="flex justify-end gap-2">
              <ToolButton
                variant="primary"
                size="sm"
                onClick={() => {
                  const parsed = parseImportedChapters(importText)
                  if (parsed.length > 0) {
                    setChapters(parsed)
                    const maxSec = parsed[parsed.length - 1].timeSec + 60
                    if (!videoInfo && maxSec > demoDuration) setDemoDuration(maxSec)
                    setShowImport(false)
                  }
                }}
              >
                <Sparkles className="h-3.5 w-3.5" />
                {copy.importApply}
              </ToolButton>
            </div>
          </div>
        )}

        <div className="space-y-2">
          {segments.map((seg, idx) => (
            <div
              key={seg.id}
              className="grid grid-cols-1 items-center gap-2 rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-2.5 md:grid-cols-[88px_104px_1fr_1fr_auto]"
            >
              {/* Thumbnail */}
              <div className="flex items-center gap-2">
                <div
                  className="relative flex h-12 w-20 shrink-0 items-center justify-center overflow-hidden rounded-md border border-[var(--pt-border)] bg-[var(--pt-surface)]"
                  style={{ borderLeftWidth: 3, borderLeftColor: seg.color }}
                >
                  {seg.thumbDataUrl ? (
                    <img
                      src={seg.thumbDataUrl}
                      alt={seg.title}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="pt-mono text-xs font-bold text-[var(--pt-ink-muted)]">
                      #{String(idx + 1).padStart(2, '0')}
                    </span>
                  )}
                </div>
              </div>

              {/* Timestamp */}
              <div className="flex flex-col gap-1">
                <ChapterTimestampInput
                  timeSec={seg.timeSec}
                  forceHours={totalDuration >= 3600}
                  ariaLabel={copy.timeCol}
                  onCommit={(parsed) => {
                    setChapters((prev) =>
                      prev.map((c) => (c.id === seg.id ? { ...c, timeSec: parsed } : c)),
                    )
                  }}
                />
                <span className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                  {formatDurationShort(seg.durationSec)}
                </span>
              </div>

              {/* Title */}
              <ToolInput
                value={seg.title}
                onChange={(e) =>
                  setChapters((prev) =>
                    prev.map((c) => (c.id === seg.id ? { ...c, title: e.target.value } : c)),
                  )
                }
                placeholder={copy.titleCol}
                className="py-1.5 text-xs"
              />

              {/* Note */}
              <ToolInput
                value={seg.note}
                onChange={(e) =>
                  setChapters((prev) =>
                    prev.map((c) => (c.id === seg.id ? { ...c, note: e.target.value } : c)),
                  )
                }
                placeholder={copy.noteCol}
                className="py-1.5 text-xs"
              />

              {/* Actions */}
              <div className="flex items-center justify-end gap-1">
                <ToolButton variant="ghost" size="sm" onClick={() => seekTo(seg.timeSec)}>
                  {copy.seekBtn}
                </ToolButton>
                {videoUrl && (
                  <ToolButton
                    variant="ghost"
                    size="sm"
                    onClick={() => void captureChapterThumbnail(seg.id, seg.timeSec)}
                    title={copy.captureFrame}
                  >
                    <Camera className="h-3.5 w-3.5" />
                  </ToolButton>
                )}
                <ToolButton
                  variant="ghost"
                  size="sm"
                  disabled={chapters.length <= 1}
                  onClick={() => setChapters((prev) => prev.filter((c) => c.id !== seg.id))}
                >
                  <Trash2 className="h-3.5 w-3.5 text-[var(--pt-danger)]" />
                </ToolButton>
              </div>
            </div>
          ))}
        </div>
      </ToolPanel>

      {/* Linter & Multi-format Exporter */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <ToolPanel eyebrow={copy.lintEyebrow} title={copy.lintTitle} className="lg:col-span-5">
          {lintIssues.length === 0 ? (
            <div className="flex items-start gap-2.5 rounded-xl border border-[var(--pt-success)]/40 bg-[var(--pt-success)]/10 p-3 text-xs text-[var(--pt-ink)]">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--pt-success)]" />
              <p>{copy.lintPass}</p>
            </div>
          ) : (
            <ul className="space-y-2">
              {lintIssues.map((issue, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2 rounded-xl border border-[var(--pt-danger)]/35 bg-[var(--pt-danger)]/10 p-2.5 text-xs text-[var(--pt-ink)]"
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--pt-danger)]" />
                  <span>{issue}</span>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-4 space-y-2 rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3">
            <div className="flex items-center justify-between">
              <span className="pt-label">{copy.ffmpegCmdHint}</span>
              <ToolBadge tone="accent2">FFmpeg</ToolBadge>
            </div>
            <CodeOutput
              value="ffmpeg -i input.mp4 -i chapters-ffmetadata.txt -map_metadata 1 -codec copy output-chapters.mp4"
              className="text-xs"
            />
          </div>
        </ToolPanel>

        <ToolPanel
          eyebrow={copy.exportEyebrow}
          title={copy.exportTitle}
          className="lg:col-span-7"
          actions={
            <div className="flex items-center gap-1.5">
              <CopyButton value={exportText} />
              <ToolButton variant="primary" size="sm" onClick={handleDownloadExport}>
                <Download className="h-3.5 w-3.5" />
                {copy.downloadFile}
              </ToolButton>
            </div>
          }
        >
          <div className="mb-3 flex flex-wrap gap-1.5">
            {(
              [
                ['youtube', copy.fmtYoutube],
                ['vtt', copy.fmtVtt],
                ['ffmetadata', copy.fmtFfmeta],
                ['podlove', copy.fmtPodlove],
              ] as const
            ).map(([fmt, label]) => (
              <ToolButton
                key={fmt}
                variant={exportFormat === fmt ? 'primary' : 'secondary'}
                size="sm"
                onClick={() => setExportFormat(fmt)}
              >
                {label}
              </ToolButton>
            ))}
          </div>
          <ToolField label={exportFormat.toUpperCase()}>
            <CodeOutput value={exportText} className="max-h-72 overflow-y-auto" />
          </ToolField>
        </ToolPanel>
      </div>
    </div>
  )
}
