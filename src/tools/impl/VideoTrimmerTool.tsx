import { Film, Play, Scissors, Sparkles, Upload } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { useRelayedFiles, useToolRelayScope } from '#/tools/omni/payloadRelay'
import { VideoDropzone } from '#/tools/video/VideoDropzone'
import {
  VideoEngineSelector,
  VideoProgressPanel,
} from '#/tools/video/VideoEngineBar'
import { VideoOutputCard } from '#/tools/video/VideoOutputCard'
import { VideoTimelineRange } from '#/tools/video/VideoTimelineRange'
import type { VideoContainerFormat } from '#/tools/video/types'
import { useLoadedVideo } from '#/tools/video/useLoadedVideo'
import { runVideoJob, useVideoJob } from '#/tools/video/videoPipeline'
import {
  createSampleVideoFile,
  formatTimestamp,
  parseTimeInput,
} from '#/tools/video/videoUtils'

const VIDEO_EXT_RE = /\.(mp4|m4v|webm|mov|mkv|avi|flv|wmv|ogv|3gp|ts|mts|m2ts)$/i

function isVideoFile(file: File): boolean {
  return file.type.startsWith('video/') || VIDEO_EXT_RE.test(file.name)
}

interface TrimmerCopy {
  deckDropHint: string
  deckTapHint: string
  uploadBtn: string
  sampleBtn: string
  sampleLoading: string
  dropOverlay: string
  invalidFileError: string
  eyebrow: string
  title: string
  exportBtn: string
  previewClipBtn: string
  startInput: string
  endInput: string
  cutModeLabel: string
  cutModeFast: string
  cutModeFastShort: string
  cutModeFastDesc: string
  cutModeExact: string
  cutModeExactShort: string
  cutModeExactDesc: string
  formatLabel: string
  timelineEyebrow: string
  timelineTitle: string
}

const TRIMMER_COPY: Record<LocaleId, TrimmerCopy> = {
  en: {
    deckDropHint: 'Drop video to trim',
    deckTapHint: 'Tap to choose a video clip',
    uploadBtn: 'Upload Video',
    sampleBtn: 'Load Sample',
    sampleLoading: 'Generating…',
    dropOverlay: 'Drop video to trim',
    invalidFileError: 'Please drop a video file (MP4, WebM, MOV, MKV, AVI…).',
    eyebrow: 'Clip Cutter',
    title: 'Trim Settings',
    exportBtn: 'Export Clip',
    previewClipBtn: 'Preview Selection',
    startInput: 'Start (mm:ss.ss)',
    endInput: 'End (mm:ss.ss)',
    cutModeLabel: 'Cutting Accuracy',
    cutModeFast: 'Fast Lossless Copy (Near keyframe)',
    cutModeFastShort: 'Fast Lossless',
    cutModeFastDesc: 'Zero quality loss · Keyframe snap',
    cutModeExact: 'Frame-Accurate Re-encode',
    cutModeExactShort: 'Frame-Exact',
    cutModeExactDesc: 'Exact timestamp · Re-encoded',
    formatLabel: 'Output Format',
    timelineEyebrow: 'Timeline',
    timelineTitle: 'Select In & Out Points',
  },
  'zh-CN': {
    deckDropHint: '拖入视频开始精准裁剪',
    deckTapHint: '轻触选择需要剪辑的视频',
    uploadBtn: '上传视频',
    sampleBtn: '加载示例',
    sampleLoading: '正在生成…',
    dropOverlay: '松开即可载入视频',
    invalidFileError: '请拖入视频文件（支持 MP4、WebM、MOV、MKV、AVI 等）。',
    eyebrow: '片段裁剪',
    title: '剪辑参数',
    exportBtn: '导出片段',
    previewClipBtn: '试播选中片段',
    startInput: '起点 (mm:ss.ss)',
    endInput: '终点 (mm:ss.ss)',
    cutModeLabel: '剪辑精度',
    cutModeFast: '极速无损直切（按关键帧）',
    cutModeFastShort: '极速无损直切',
    cutModeFastDesc: '零画质损失 · 关键帧对齐',
    cutModeExact: '逐帧精准重编码',
    cutModeExactShort: '逐帧精准切割',
    cutModeExactDesc: '精确到毫秒 · 重编码导出',
    formatLabel: '导出格式',
    timelineEyebrow: '时间轴',
    timelineTitle: '拖动选择起止时间',
  },
  ja: {
    deckDropHint: '動画をドロップしてトリミング',
    deckTapHint: 'タップして動画を選択',
    uploadBtn: '動画をアップロード',
    sampleBtn: 'サンプル読込',
    sampleLoading: '生成中…',
    dropOverlay: 'ドロップして動画を読み込み',
    invalidFileError: '動画ファイル（MP4 / WebM / MOV / MKV など）を選択してください。',
    eyebrow: 'トリミング',
    title: 'カット設定',
    exportBtn: 'クリップ書き出し',
    previewClipBtn: '選択範囲を再生',
    startInput: '開始 (mm:ss.ss)',
    endInput: '終了 (mm:ss.ss)',
    cutModeLabel: 'カット精度',
    cutModeFast: '高速無劣化コピー（キーフレーム基準）',
    cutModeFastShort: '高速無劣化',
    cutModeFastDesc: '劣化なし・キーフレーム基準',
    cutModeExact: 'フレーム単位で再エンコード',
    cutModeExactShort: 'フレーム単位',
    cutModeExactDesc: '正確な位置・再エンコード',
    formatLabel: '出力形式',
    timelineEyebrow: 'タイムライン',
    timelineTitle: '開始・終了位置を選択',
  },
}

const FORMAT_OPTIONS: Array<{ id: VideoContainerFormat; label: string; sub: string }> = [
  { id: 'mp4', label: 'MP4', sub: 'H.264' },
  { id: 'webm', label: 'WEBM', sub: 'VP9' },
  { id: 'mov', label: 'MOV', sub: 'QuickTime' },
  { id: 'mkv', label: 'MKV', sub: 'Matroska' },
]

export function VideoTrimmerTool() {
  const copy = useLocalizedCopy(TRIMMER_COPY)
  const job = useVideoJob()
  const videoRef = useRef<HTMLVideoElement>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const previewingSelectionRef = useRef(false)
  const dragDepthRef = useRef(0)
  const mountedRef = useRef(true)

  const [startSec, setStartSec] = useState(0)
  const [endSec, setEndSec] = useState(3)
  const [startText, setStartText] = useState('00:00.00')
  const [endText, setEndText] = useState('00:03.00')
  const [currentTime, setCurrentTime] = useState(0)
  const [exactCut, setExactCut] = useState(false)
  const [format, setFormat] = useState<VideoContainerFormat>('mp4')
  const [draggingFile, setDraggingFile] = useState(false)
  const [fileError, setFileError] = useState<string | null>(null)
  const [loadingSample, setLoadingSample] = useState(false)

  const syncRange = (nextStart: number, nextEnd: number) => {
    setStartSec(nextStart)
    setEndSec(nextEnd)
    setStartText(formatTimestamp(nextStart))
    setEndText(formatTimestamp(nextEnd))
  }

  const { video, handleFile, clear } = useLoadedVideo((loaded) => {
    previewingSelectionRef.current = false
    job.clearResult()
    const dur = loaded.duration > 0 ? loaded.duration : 10
    syncRange(0, dur)
    setCurrentTime(0)
  })

  const relayScope = useToolRelayScope()
  const relayEnabled = relayScope ? relayScope.isPrimaryStage : true

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  const acceptIncomingFiles = useCallback(
    (files: readonly File[]) => {
      const match = files.find(isVideoFile)
      if (!match) {
        setFileError(copy.invalidFileError)
        return
      }
      setFileError(null)
      handleFile(match)
    },
    [copy.invalidFileError, handleFile],
  )

  const acceptIncomingRef = useRef(acceptIncomingFiles)
  acceptIncomingRef.current = acceptIncomingFiles

  useRelayedFiles(
    relayScope?.toolId,
    (files) => {
      const match = files.find(isVideoFile)
      if (match) acceptIncomingRef.current([match])
    },
    { disabled: !relayEnabled || Boolean(video) },
  )

  const handleLoadSample = async () => {
    if (loadingSample) return
    setLoadingSample(true)
    setFileError(null)
    try {
      const sample = await createSampleVideoFile()
      if (!mountedRef.current) return
      handleFile(sample)
    } catch (err) {
      if (mountedRef.current) {
        setFileError(err instanceof Error ? err.message : String(err))
      }
    } finally {
      if (mountedRef.current) setLoadingSample(false)
    }
  }

  const handlePreviewSelection = () => {
    const el = videoRef.current
    if (!el) return
    el.currentTime = startSec
    previewingSelectionRef.current = true
    void el.play().catch(() => {
      previewingSelectionRef.current = false
    })
  }

  const handleExport = () => {
    if (!video) return
    void job.execute(({ engineMode, signal, onProgress }) =>
      runVideoJob(
        video.file,
        {
          format,
          trim: { start: startSec, end: endSec },
          fastCopy: !exactCut,
          forceTranscode: exactCut,
          quality: exactCut ? 'high' : undefined,
          filenameSuffix: '-trimmed',
        },
        { engineMode, signal, onProgress },
      ),
    )
  }

  return (
    <div
      className="relative flex flex-1 flex-col gap-4"
      onDragEnter={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        dragDepthRef.current += 1
        setDraggingFile(true)
      }}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
      }}
      onDragLeave={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        dragDepthRef.current = Math.max(0, dragDepthRef.current - 1)
        if (dragDepthRef.current === 0) setDraggingFile(false)
      }}
      onDrop={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        dragDepthRef.current = 0
        setDraggingFile(false)
        if (e.dataTransfer.files.length > 0) {
          acceptIncomingFiles(Array.from(e.dataTransfer.files))
        }
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="video/*,.mkv,.avi,.mov,.flv,.wmv,.webm,.mp4,.m4v,.ts,.ogv,.3gp"
        className="hidden"
        onChange={(e) => {
          const files = e.target.files
          if (files && files.length > 0) acceptIncomingFiles(Array.from(files))
          e.target.value = ''
        }}
      />

      {draggingFile && (
        <div
          className="pointer-events-none fixed inset-4 z-50 flex flex-col items-center justify-center gap-3 border-2 border-dashed border-[var(--pt-accent)] bg-[color-mix(in_srgb,var(--pt-bg)_88%,transparent)] backdrop-blur-md"
          style={{ borderRadius: 'var(--pt-radius-card)' }}
        >
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] shadow-lg">
            <Scissors className="h-8 w-8" />
          </div>
          <div className="text-lg font-extrabold tracking-tight text-[var(--pt-ink)]">
            {copy.dropOverlay}
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════
          STATE 1: EMPTY — Precision Trim Hardware Deck
         ═══════════════════════════════════════════════════════════════ */}
      {!video && (
        <div className="flex flex-col items-center gap-4 px-2 py-2 lg:my-auto">
          {/* Desktop Dual-Card Deck */}
          <div className="hidden w-full max-w-[1200px] grid-cols-[minmax(0,1.15fr)_auto_minmax(0,1fr)] items-center gap-4 lg:grid">
            {/* LEFT CARD — Cinema Timeline Viewfinder */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="group relative flex flex-col overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 text-left shadow-[var(--pt-shadow-card)] transition-all hover:border-[var(--pt-accent)] hover:shadow-md cursor-pointer"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  <Film className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  IN / OUT TIMELINE
                </span>
                <span className="rounded bg-[var(--pt-surface-alt)] px-2 py-0.5 pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink-muted)]">
                  {exactCut ? 'EXACT' : 'LOSSLESS'}
                </span>
              </div>

              {/* Stylized dark cinema monitor + trim handle rail */}
              <div
                className="relative flex aspect-[16/10] w-full flex-col justify-between overflow-hidden border border-white/10 bg-[#111318] p-4"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <div className="flex items-center justify-between pt-mono text-[0.75rem] text-white/55">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--pt-accent)]" />
                    CLIP PREVIEW
                  </span>
                  <span>00:12.40</span>
                </div>

                {/* Center Upload Cue */}
                <div className="flex flex-col items-center justify-center gap-1.5 py-2">
                  <div className="flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white transition-transform duration-200 group-hover:scale-105 group-hover:border-[var(--pt-accent)] group-hover:bg-[var(--pt-accent)] group-hover:text-[var(--pt-accent-ink)]">
                    <Upload className="h-5 w-5" />
                  </div>
                  <span className="text-xs font-semibold text-white/85">
                    {copy.deckDropHint}
                  </span>
                </div>

                {/* Visual IN / OUT Trim Bracket */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between pt-mono text-[0.75rem] text-white/60">
                    <span>IN 00:02.40</span>
                    <span>OUT 00:14.80</span>
                  </div>
                  <div className="relative h-6 w-full overflow-hidden rounded bg-white/10">
                    {/* Dimmed trimmed-out ends */}
                    <div className="absolute inset-y-0 left-0 w-[18%] bg-black/55" />
                    <div className="absolute inset-y-0 right-0 w-[22%] bg-black/55" />
                    {/* Active selected bracket */}
                    <div className="absolute inset-y-0 left-[18%] right-[22%] border-y-2 border-[var(--pt-accent)] bg-[var(--pt-accent)]/25">
                      <span className="absolute inset-y-0 left-0 w-1.5 bg-[var(--pt-accent)]" />
                      <span className="absolute inset-y-0 right-0 w-1.5 bg-[var(--pt-accent)]" />
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between pt-mono text-xs text-[var(--pt-ink-muted)]">
                <span>MP4 · WEBM · MOV · MKV</span>
                <span className="font-semibold text-[var(--pt-accent)]">
                  {copy.uploadBtn} →
                </span>
              </div>
            </button>

            {/* CENTER BUS */}
            <div className="flex flex-col items-center gap-2 px-1">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-accent)] shadow-sm">
                <Scissors className="h-4 w-4" />
              </div>
              <span className="rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5 pt-mono text-[0.75rem] font-bold tracking-wider text-[var(--pt-ink-soft)] uppercase">
                {exactCut ? 'EXACT' : 'COPY'} → {format.toUpperCase()}
              </span>
            </div>

            {/* RIGHT CARD — Trim Output Cartridge */}
            <div
              className="flex flex-col justify-between gap-4 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 shadow-[var(--pt-shadow-card)]"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              {/* Cut Mode Selector */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                    {copy.cutModeLabel}
                  </span>
                  <span className="pt-mono text-[0.75rem] font-semibold text-[var(--pt-accent)]">
                    {exactCut ? 'H.264 / VP9' : 'STREAM COPY'}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setExactCut(false)}
                    className={`flex cursor-pointer flex-col gap-0.5 border px-3 py-2.5 text-left transition-all ${
                      !exactCut
                        ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-ink)] shadow-sm'
                        : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-border-strong)]'
                    }`}
                    style={{ borderRadius: 'var(--pt-radius-input)' }}
                  >
                    <span className="text-xs font-bold">{copy.cutModeFastShort}</span>
                    <span className="text-xs text-[var(--pt-ink-muted)]">
                      {copy.cutModeFastDesc}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setExactCut(true)}
                    className={`flex cursor-pointer flex-col gap-0.5 border px-3 py-2.5 text-left transition-all ${
                      exactCut
                        ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-ink)] shadow-sm'
                        : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-border-strong)]'
                    }`}
                    style={{ borderRadius: 'var(--pt-radius-input)' }}
                  >
                    <span className="text-xs font-bold">{copy.cutModeExactShort}</span>
                    <span className="text-xs text-[var(--pt-ink-muted)]">
                      {copy.cutModeExactDesc}
                    </span>
                  </button>
                </div>
              </div>

              {/* Output Format 2x2 Keycaps */}
              <div className="space-y-2">
                <span className="pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  {copy.formatLabel}
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {FORMAT_OPTIONS.map((opt) => {
                    const active = format === opt.id
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setFormat(opt.id)}
                        className={`flex cursor-pointer items-center justify-between border px-3 py-2 text-left transition-all ${
                          active
                            ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] shadow-sm'
                            : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)] hover:border-[var(--pt-border-strong)]'
                        }`}
                        style={{ borderRadius: 'var(--pt-radius-input)' }}
                      >
                        <span className="pt-mono text-xs font-extrabold">{opt.label}</span>
                        <span
                          className={`pt-mono text-[0.75rem] ${
                            active ? 'opacity-85' : 'text-[var(--pt-ink-muted)]'
                          }`}
                        >
                          {opt.sub}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Output Filename Preview */}
              <div className="flex items-center justify-between border-t border-[var(--pt-border-subtle)] pt-2.5 pt-mono text-xs text-[var(--pt-ink-muted)]">
                <span className="truncate">clip-trimmed.{format}</span>
                <span>{exactCut ? 'HIGH QUALITY' : 'NO RE-ENCODE'}</span>
              </div>
            </div>
          </div>

          {/* Mobile Compact Deck */}
          <div
            className="flex w-full flex-col gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 lg:hidden"
            style={{ borderRadius: 'var(--pt-radius-card)' }}
          >
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex cursor-pointer flex-col items-center justify-center gap-2 border-2 border-dashed border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-4 py-6 text-center transition-colors hover:border-[var(--pt-accent)]"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <Scissors className="h-7 w-7 text-[var(--pt-accent)]" />
              <span className="text-sm font-bold text-[var(--pt-ink)]">{copy.deckTapHint}</span>
              <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                MP4 · WebM · MOV · MKV
              </span>
            </button>

            <div className="grid grid-cols-2 gap-1.5">
              <ToolButton
                size="sm"
                variant={!exactCut ? 'primary' : 'secondary'}
                onClick={() => setExactCut(false)}
              >
                {copy.cutModeFastShort}
              </ToolButton>
              <ToolButton
                size="sm"
                variant={exactCut ? 'primary' : 'secondary'}
                onClick={() => setExactCut(true)}
              >
                {copy.cutModeExactShort}
              </ToolButton>
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {FORMAT_OPTIONS.map((opt) => (
                <ToolButton
                  key={opt.id}
                  size="sm"
                  variant={format === opt.id ? 'primary' : 'secondary'}
                  onClick={() => setFormat(opt.id)}
                >
                  {opt.label}
                </ToolButton>
              ))}
            </div>
          </div>

          {/* Primary CTA Row */}
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <ToolButton
              variant="primary"
              className="px-5 py-2.5 text-sm font-bold"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="h-4 w-4" />
              <span>{copy.uploadBtn}</span>
            </ToolButton>
            <ToolButton
              variant="secondary"
              className="px-4 py-2.5 text-sm"
              disabled={loadingSample}
              onClick={() => void handleLoadSample()}
            >
              <Sparkles className="h-4 w-4" />
              <span>{loadingSample ? copy.sampleLoading : copy.sampleBtn}</span>
            </ToolButton>
          </div>

          {fileError && (
            <div className="text-center text-xs font-medium text-[var(--pt-danger)]">
              {fileError}
            </div>
          )}
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════
          STATE 2: ACTIVE — Video Loaded Trimmer Workspace
         ═══════════════════════════════════════════════════════════════ */}
      {video && (
        <>
          <VideoDropzone
            onFile={handleFile}
            compact
            currentVideo={video}
            onClear={() => {
              previewingSelectionRef.current = false
              clear()
              job.clearResult()
            }}
          />

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <ToolPanel
              className="lg:col-span-5"
              eyebrow={copy.eyebrow}
              title={copy.title}
              actions={
                <ToolButton
                  variant="primary"
                  size="sm"
                  onClick={handleExport}
                  disabled={job.running}
                >
                  <Scissors className="h-3.5 w-3.5" />
                  <span>{copy.exportBtn}</span>
                </ToolButton>
              }
            >
              <div className="space-y-4">
                <VideoEngineSelector
                  value={job.engineMode}
                  onChange={job.setEngineMode}
                  disabled={job.running}
                />

                <div className="grid grid-cols-2 gap-3">
                  <ToolField label={copy.startInput}>
                    <ToolInput
                      size="sm"
                      value={startText}
                      onChange={(e) => setStartText(e.target.value)}
                      onBlur={() => {
                        const parsed = parseTimeInput(startText)
                        if (parsed !== null) {
                          const maxStart = Math.max(0, endSec - 0.1)
                          const clamped = Math.max(0, Math.min(parsed, maxStart))
                          syncRange(clamped, endSec)
                        } else {
                          setStartText(formatTimestamp(startSec))
                        }
                      }}
                    />
                  </ToolField>

                  <ToolField label={copy.endInput}>
                    <ToolInput
                      size="sm"
                      value={endText}
                      onChange={(e) => setEndText(e.target.value)}
                      onBlur={() => {
                        const parsed = parseTimeInput(endText)
                        if (parsed !== null) {
                          const clamped =
                            video.duration > 0
                              ? Math.max(
                                  Math.min(video.duration, startSec + 0.1),
                                  Math.min(parsed, video.duration),
                                )
                              : Math.max(startSec + 0.1, parsed)
                          syncRange(startSec, clamped)
                        } else {
                          setEndText(formatTimestamp(endSec))
                        }
                      }}
                    />
                  </ToolField>
                </div>

                <ToolField label={copy.cutModeLabel}>
                  <ToolSelect
                    size="sm"
                    value={exactCut ? 'exact' : 'fast'}
                    onChange={(e) => setExactCut(e.target.value === 'exact')}
                  >
                    <option value="fast">{copy.cutModeFast}</option>
                    <option value="exact">{copy.cutModeExact}</option>
                  </ToolSelect>
                </ToolField>

                <ToolField label={copy.formatLabel}>
                  <ToolSelect
                    size="sm"
                    value={format}
                    onChange={(e) => setFormat(e.target.value as VideoContainerFormat)}
                  >
                    <option value="mp4">MP4</option>
                    <option value="webm">WebM</option>
                    <option value="mov">MOV</option>
                    <option value="mkv">MKV</option>
                  </ToolSelect>
                </ToolField>

                {video.browserPlayable && (
                  <ToolButton
                    variant="secondary"
                    size="sm"
                    onClick={handlePreviewSelection}
                  >
                    <Play className="h-3.5 w-3.5" />
                    <span>{copy.previewClipBtn}</span>
                  </ToolButton>
                )}

                <VideoProgressPanel
                  running={job.running}
                  progress={job.progress}
                  error={job.error}
                  fallbackReason={job.result?.fallbackReason}
                  onCancel={job.cancel}
                />
              </div>
            </ToolPanel>

            <ToolPanel
              className="lg:col-span-7"
              eyebrow={copy.timelineEyebrow}
              title={copy.timelineTitle}
            >
              <div className="space-y-4">
                {video.browserPlayable && (
                  <div
                    className="flex items-center justify-center overflow-hidden border border-[var(--pt-border)] bg-black/90 p-2"
                    style={{ borderRadius: 'var(--pt-radius-input)' }}
                  >
                    <video
                      ref={videoRef}
                      src={video.url}
                      controls
                      playsInline
                      onPause={() => {
                        previewingSelectionRef.current = false
                      }}
                      onEnded={() => {
                        previewingSelectionRef.current = false
                      }}
                      onSeeking={(e) => {
                        const t = e.currentTarget.currentTime
                        if (
                          previewingSelectionRef.current &&
                          (t < startSec - 0.1 || t >= endSec)
                        ) {
                          previewingSelectionRef.current = false
                        }
                      }}
                      onTimeUpdate={(e) => {
                        const t = e.currentTarget.currentTime
                        setCurrentTime(t)
                        if (
                          previewingSelectionRef.current &&
                          t >= endSec &&
                          !e.currentTarget.paused
                        ) {
                          previewingSelectionRef.current = false
                          e.currentTarget.pause()
                        }
                      }}
                      className="max-h-[42svh] w-full object-contain"
                    />
                  </div>
                )}

                {video.duration > 0 && (
                  <VideoTimelineRange
                    duration={video.duration}
                    start={startSec}
                    end={endSec}
                    currentTime={currentTime}
                    onChange={syncRange}
                    onSeek={(t) => {
                      previewingSelectionRef.current = false
                      if (videoRef.current) videoRef.current.currentTime = t
                    }}
                  />
                )}
              </div>
            </ToolPanel>
          </div>

          {job.result && (
            <VideoOutputCard result={job.result} originalSize={video.size} />
          )}
        </>
      )}
    </div>
  )
}
