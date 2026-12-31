import { Archive, Camera, Download, Images, Sparkles, Upload } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { VideoDropzone } from '#/tools/video/VideoDropzone'
import {
  EngineResultBadge,
  VideoEngineSelector,
  VideoProgressPanel,
} from '#/tools/video/VideoEngineBar'
import { VideoTimelineRange } from '#/tools/video/VideoTimelineRange'
import {
  FRAME_FORMAT_META,
  type ExtractedFrame,
  type FrameImageFormat,
  type ResolvedVideoEngine,
} from '#/tools/video/types'
import { useLoadedVideo } from '#/tools/video/useLoadedVideo'
import { useVideoStageInput } from '#/tools/video/useVideoStageInput'
import { extractVideoFrames, useVideoJob } from '#/tools/video/videoPipeline'
import {
  buildOutputFilename,
  createStoreZip,
  downloadBlob,
  formatBytes,
  formatTimestamp,
} from '#/tools/video/videoUtils'

type CaptureMode = 'fps' | 'count' | 'single'

interface FramesCopy {
  eyebrow: string
  title: string
  extractBtn: string
  snapCurrentBtn: string
  modeLabel: string
  modeFps: string
  modeCount: string
  modeSingle: string
  fpsLabel: string
  countLabel: string
  formatLabel: string
  maxWidthLabel: string
  keepOriginal: string
  qualityLabel: (q: number) => string
  estimatedFrames: (n: number) => string
  galleryEyebrow: string
  galleryTitle: (n: number) => string
  downloadZip: string
  zipping: string
  downloadOne: string
}

const FRAMES_COPY: Record<LocaleId, FramesCopy> = {
  en: {
    eyebrow: 'Frame Extractor',
    title: 'Video to Image Frames',
    extractBtn: 'Extract Frames',
    snapCurrentBtn: 'Capture Current Frame',
    modeLabel: 'Sampling Mode',
    modeFps: 'By Frame Rate (FPS)',
    modeCount: 'Fixed Frame Count (Evenly Spaced)',
    modeSingle: 'Single Frame at Current Playhead',
    fpsLabel: 'Frames per Second',
    countLabel: 'Number of Frames (max 120)',
    formatLabel: 'Image Format',
    maxWidthLabel: 'Max Width',
    keepOriginal: 'Original Width',
    qualityLabel: (q) => `Quality: ${q}%`,
    estimatedFrames: (n) => `${n} frames will be extracted`,
    galleryEyebrow: 'Extracted Gallery',
    galleryTitle: (n) => `${n} Captured Frames`,
    downloadZip: 'Download All (.zip)',
    zipping: 'Packaging ZIP…',
    downloadOne: 'Save',
  },
  'zh-CN': {
    eyebrow: '逐帧提取',
    title: '视频转图片帧 (To Frames)',
    extractBtn: '批量提取帧',
    snapCurrentBtn: '截取当前画面',
    modeLabel: '抽帧方式',
    modeFps: '按帧率（每秒提取 N 帧）',
    modeCount: '按固定总帧数（均匀抽帧）',
    modeSingle: '仅截取播放器当前时间点',
    fpsLabel: '每秒帧数 (FPS)',
    countLabel: '提取帧数（最多 120 帧）',
    formatLabel: '导出图片格式',
    maxWidthLabel: '最大宽度',
    keepOriginal: '保持原始宽度',
    qualityLabel: (q) => `导出画质：${q}%`,
    estimatedFrames: (n) => `预计提取 ${n} 张帧图`,
    galleryEyebrow: '提取结果',
    galleryTitle: (n) => `已提取 ${n} 张图片帧`,
    downloadZip: '一键打包下载 (.zip)',
    zipping: '打包 ZIP 中…',
    downloadOne: '下载',
  },
  ja: {
    eyebrow: 'フレーム抽出',
    title: '動画から連番画像 (To Frames)',
    extractBtn: 'フレーム抽出',
    snapCurrentBtn: '現在フレームを保存',
    modeLabel: '抽出モード',
    modeFps: 'フレームレート指定 (FPS)',
    modeCount: '枚数指定（等間隔）',
    modeSingle: '現在の再生位置を1枚取得',
    fpsLabel: '抽出 FPS',
    countLabel: '抽出枚数（最大120枚）',
    formatLabel: '画像形式',
    maxWidthLabel: '最大幅',
    keepOriginal: '元の幅を維持',
    qualityLabel: (q) => `画質: ${q}%`,
    estimatedFrames: (n) => `約 ${n} 枚のフレームを抽出します`,
    galleryEyebrow: '抽出ギャラリー',
    galleryTitle: (n) => `${n} 枚のフレームを抽出済み`,
    downloadZip: '一括 ZIP ダウンロード',
    zipping: 'ZIP 作成中…',
    downloadOne: '保存',
  },
}

interface FramesJobPayload {
  frames: ExtractedFrame[]
  engine: ResolvedVideoEngine
}

export function VideoToFramesTool() {
  const copy = useLocalizedCopy(FRAMES_COPY)
  const job = useVideoJob<FramesJobPayload>()
  const videoRef = useRef<HTMLVideoElement>(null)
  const prevFramesRef = useRef<ExtractedFrame[]>([])

  const [startSec, setStartSec] = useState(0)
  const [endSec, setEndSec] = useState(3)
  const [currentTime, setCurrentTime] = useState(0)
  const [mode, setMode] = useState<CaptureMode>('count')
  const [fps, setFps] = useState(2)
  const [frameCount, setFrameCount] = useState(12)
  const [format, setFormat] = useState<FrameImageFormat>('image/png')
  const [quality, setQuality] = useState(92)
  const [maxWidth, setMaxWidth] = useState(0)
  const [zipping, setZipping] = useState(false)

  const revokeFrameList = (list: ExtractedFrame[]) => {
    for (const f of list) URL.revokeObjectURL(f.url)
  }

  const { video, handleFile, clear } = useLoadedVideo((loaded) => {
    revokeFrameList(prevFramesRef.current)
    prevFramesRef.current = []
    job.clearResult()
    setStartSec(0)
    setEndSec(loaded.duration > 0 ? loaded.duration : 10)
    setCurrentTime(0)
  })

  useEffect(() => {
    return () => revokeFrameList(prevFramesRef.current)
  }, [])

  const plannedTimestamps = useMemo(() => {
    if (!video) return []
    const clipDuration = Math.max(0.05, endSec - startSec)
    if (mode === 'single') {
      return [Math.max(0, currentTime)]
    }
    if (mode === 'count') {
      const n = Math.min(120, Math.max(1, Math.round(frameCount)))
      if (n === 1) return [startSec]
      return Array.from({ length: n }, (_, i) =>
        startSec + (clipDuration * i) / (n - 1),
      )
    }
    const safeFps = Number.isFinite(fps) ? Math.max(0.2, Math.min(30, fps)) : 1
    const total = Math.min(120, Math.max(1, Math.floor(clipDuration * safeFps) + 1))
    return Array.from({ length: total }, (_, i) =>
      Math.min(endSec, startSec + i / safeFps),
    )
  }, [video, mode, startSec, endSec, currentTime, frameCount, fps])

  const runExtraction = (timestamps: number[]) => {
    if (!video || timestamps.length === 0) return
    void job.execute(async ({ engineMode, signal, onProgress }) => {
      const isSingleFrame = timestamps.length === 1
      const safeFps = Number.isFinite(fps) ? Math.max(0.2, Math.min(30, fps)) : 1
      const effectiveStartSec = isSingleFrame ? Math.max(0, timestamps[0]) : startSec
      const effectiveEndSec = isSingleFrame ? effectiveStartSec + 0.1 : endSec
      const effectiveFps = isSingleFrame
        ? 1
        : mode === 'fps'
          ? safeFps
          : (timestamps.length - 1) / Math.max(0.1, endSec - startSec)
      const out = await extractVideoFrames(video, {
        timestamps,
        startSec: effectiveStartSec,
        endSec: effectiveEndSec,
        fps: effectiveFps,
        maxWidth: maxWidth > 0 ? maxWidth : undefined,
        format,
        quality: quality / 100,
        engineMode,
        signal,
        onProgress,
      })
      revokeFrameList(prevFramesRef.current)
      prevFramesRef.current = out.frames
      return out
    })
  }

  const handleDownloadZip = async () => {
    if (!video || !job.result || job.result.frames.length === 0) return
    setZipping(true)
    try {
      const zipBlob = await createStoreZip(
        job.result.frames.map((f) => ({ name: f.filename, blob: f.blob })),
      )
      downloadBlob(
        zipBlob,
        buildOutputFilename(video.name, '-frames', 'zip'),
      )
    } finally {
      setZipping(false)
    }
  }

  const stage = useVideoStageInput({
    onFile: handleFile,
    hasVideo: Boolean(video),
  })

  const formatExt = FRAME_FORMAT_META[format].ext.toUpperCase()

  return (
    <div className="relative flex flex-1 flex-col gap-4" {...stage.rootDragProps}>
      <input
        ref={stage.fileInputRef}
        type="file"
        accept="video/*,.mkv,.avi,.mov,.flv,.wmv,.webm,.mp4,.m4v,.ts,.ogv,.3gp"
        className="hidden"
        onChange={stage.onInputChange}
      />

      {stage.draggingFile && (
        <div
          className="pointer-events-none fixed inset-4 z-50 flex flex-col items-center justify-center gap-3 border-2 border-dashed border-[var(--pt-accent)] bg-[color-mix(in_srgb,var(--pt-bg)_88%,transparent)] backdrop-blur-md"
          style={{ borderRadius: 'var(--pt-radius-card)' }}
        >
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] shadow-lg">
            <Images className="h-8 w-8" />
          </div>
          <div className="text-lg font-extrabold tracking-tight text-[var(--pt-ink)]">
            {stage.stageCopy.dropOverlay}
          </div>
        </div>
      )}

      {/* STATE 1: EMPTY — Frame Extractor Deck */}
      {!video && (
        <div className="flex flex-col items-center gap-4 px-2 py-2 lg:my-auto">
          <div className="hidden w-full max-w-[1200px] grid-cols-[minmax(0,1.15fr)_auto_minmax(0,1fr)] items-center gap-4 lg:grid">
            {/* LEFT CARD — Filmstrip Sampling Preview */}
            <button
              type="button"
              onClick={stage.openFilePicker}
              className="group relative flex cursor-pointer flex-col overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 text-left shadow-[var(--pt-shadow-card)] transition-all hover:border-[var(--pt-accent)] hover:shadow-md"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  <Images className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  {copy.eyebrow}
                </span>
                <span className="rounded bg-[var(--pt-surface-alt)] px-2 py-0.5 pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink-muted)]">
                  {mode === 'count' ? `${frameCount} FRAMES` : mode === 'fps' ? `${fps} FPS` : '1 FRAME'}
                </span>
              </div>

              <div
                className="flex aspect-[16/10] w-full flex-col justify-between border border-white/10 bg-[#12151e] p-4"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <div className="grid flex-1 grid-cols-3 gap-2">
                  {['00:01.0', '00:03.5', '00:06.0', '00:08.5', '00:11.0', '00:13.5'].map((ts, i) => (
                    <div
                      key={ts}
                      className={`flex flex-col justify-between rounded border p-1.5 ${
                        mode === 'single' && i !== 0
                          ? 'border-white/10 bg-white/5 opacity-30'
                          : 'border-[var(--pt-accent)]/45 bg-gradient-to-br from-white/12 to-white/4'
                      }`}
                    >
                      <span className="pt-mono text-[0.75rem] font-bold text-[var(--pt-accent)]">
                        #{i + 1}
                      </span>
                      <span className="pt-mono text-[0.75rem] text-white/65">{ts}</span>
                    </div>
                  ))}
                </div>

                <div className="mt-2.5 flex items-center justify-between pt-mono text-[0.75rem] text-white/60">
                  <span>{stage.stageCopy.dropHint}</span>
                  <span className="text-[var(--pt-accent)]">.{formatExt} / ZIP</span>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between pt-mono text-xs text-[var(--pt-ink-muted)]">
                <span>MAX 120 FRAMES · INSTANT ZIP</span>
                <span className="font-semibold text-[var(--pt-accent)]">
                  {stage.stageCopy.uploadVideo} →
                </span>
              </div>
            </button>

            {/* CENTER BUS */}
            <div className="flex flex-col items-center gap-2 px-1">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-accent)] shadow-sm">
                <Images className="h-4 w-4" />
              </div>
              <span className="rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5 pt-mono text-[0.75rem] font-bold tracking-wider text-[var(--pt-ink-soft)] uppercase">
                → {formatExt} ZIP
              </span>
            </div>

            {/* RIGHT CARD — Sampling Spec Cartridge */}
            <div
              className="flex flex-col justify-between gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 shadow-[var(--pt-shadow-card)]"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="space-y-1.5">
                <span className="pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  {copy.modeLabel}
                </span>
                <div className="flex flex-col gap-1.5">
                  {(
                    [
                      ['count', copy.modeCount],
                      ['fps', copy.modeFps],
                      ['single', copy.modeSingle],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setMode(id)}
                      className={`cursor-pointer border px-3 py-1.5 text-left text-xs font-semibold transition-all ${
                        mode === id
                          ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                          : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)] hover:border-[var(--pt-border-strong)]'
                      }`}
                      style={{ borderRadius: 'var(--pt-radius-input)' }}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <ToolField label={copy.formatLabel}>
                  <ToolSelect
                    size="sm"
                    value={format}
                    onChange={(e) => setFormat(e.target.value as FrameImageFormat)}
                  >
                    {(Object.keys(FRAME_FORMAT_META) as FrameImageFormat[]).map((fmt) => (
                      <option key={fmt} value={fmt}>
                        {FRAME_FORMAT_META[fmt].label}
                      </option>
                    ))}
                  </ToolSelect>
                </ToolField>

                <ToolField label={copy.maxWidthLabel}>
                  <ToolSelect
                    size="sm"
                    value={String(maxWidth)}
                    onChange={(e) => setMaxWidth(Number(e.target.value))}
                  >
                    <option value="0">{copy.keepOriginal}</option>
                    <option value="1920">1920 px</option>
                    <option value="1280">1280 px</option>
                    <option value="800">800 px</option>
                    <option value="480">480 px</option>
                  </ToolSelect>
                </ToolField>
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
              onClick={stage.openFilePicker}
              className="flex cursor-pointer flex-col items-center justify-center gap-2 border-2 border-dashed border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-4 py-6 text-center transition-colors hover:border-[var(--pt-accent)]"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <Images className="h-7 w-7 text-[var(--pt-accent)]" />
              <div className="text-sm font-bold text-[var(--pt-ink)]">{stage.stageCopy.dropHint}</div>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <ToolButton
              variant="primary"
              className="px-5 py-2.5 text-sm font-bold"
              onClick={stage.openFilePicker}
            >
              <Upload className="h-4 w-4" />
              <span>{stage.stageCopy.uploadVideo}</span>
            </ToolButton>
            <ToolButton
              variant="secondary"
              className="px-4 py-2.5 text-sm"
              disabled={stage.loadingSample}
              onClick={() => void stage.loadSample()}
            >
              <Sparkles className="h-4 w-4" />
              <span>
                {stage.loadingSample
                  ? stage.stageCopy.generating
                  : stage.stageCopy.loadSample}
              </span>
            </ToolButton>
          </div>

          {stage.fileError && (
            <div className="text-center text-xs font-medium text-[var(--pt-danger)]">
              {stage.fileError}
            </div>
          )}
        </div>
      )}

      {/* STATE 2: ACTIVE — Video Loaded Frame Extractor */}
      {video && (
        <>
          <VideoDropzone
            onFile={handleFile}
            compact
            currentVideo={video}
            onClear={() => {
              revokeFrameList(prevFramesRef.current)
              prevFramesRef.current = []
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
                  onClick={() => runExtraction(plannedTimestamps)}
                  disabled={job.running}
                >
                  <Images className="h-3.5 w-3.5" />
                  <span>{copy.extractBtn}</span>
                </ToolButton>
              }
            >
              <div className="space-y-4">
                <VideoEngineSelector
                  value={job.engineMode}
                  onChange={job.setEngineMode}
                  disabled={job.running}
                />

                <ToolField label={copy.modeLabel}>
                  <ToolSelect
                    size="sm"
                    value={mode}
                    onChange={(e) => setMode(e.target.value as CaptureMode)}
                  >
                    <option value="count">{copy.modeCount}</option>
                    <option value="fps">{copy.modeFps}</option>
                    <option value="single">{copy.modeSingle}</option>
                  </ToolSelect>
                </ToolField>

                {mode === 'fps' && (
                  <ToolField label={copy.fpsLabel}>
                    <ToolInput
                      size="sm"
                      type="number"
                      min="0.2"
                      max="30"
                      step="0.2"
                      value={fps}
                      onChange={(e) => {
                        const raw = e.target.value.trim() === '' ? 1 : Number(e.target.value)
                        setFps(Number.isFinite(raw) ? Math.min(30, Math.max(0.2, raw)) : 1)
                      }}
                    />
                  </ToolField>
                )}

                {mode === 'count' && (
                  <ToolField label={copy.countLabel}>
                    <ToolInput
                      size="sm"
                      type="number"
                      min="1"
                      max="120"
                      value={frameCount}
                      onChange={(e) =>
                        setFrameCount(Math.min(120, Math.max(1, Number(e.target.value) || 1)))
                      }
                    />
                  </ToolField>
                )}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <ToolField label={copy.formatLabel}>
                    <ToolSelect
                      size="sm"
                      value={format}
                      onChange={(e) => setFormat(e.target.value as FrameImageFormat)}
                    >
                      {(Object.keys(FRAME_FORMAT_META) as FrameImageFormat[]).map((fmt) => (
                        <option key={fmt} value={fmt}>
                          {FRAME_FORMAT_META[fmt].label}
                        </option>
                      ))}
                    </ToolSelect>
                  </ToolField>

                  <ToolField label={copy.maxWidthLabel}>
                    <ToolSelect
                      size="sm"
                      value={String(maxWidth)}
                      onChange={(e) => setMaxWidth(Number(e.target.value))}
                    >
                      <option value="0">{copy.keepOriginal}</option>
                      <option value="1920">1920 px</option>
                      <option value="1280">1280 px</option>
                      <option value="800">800 px</option>
                      <option value="480">480 px</option>
                    </ToolSelect>
                  </ToolField>
                </div>

                {format !== 'image/png' && (
                  <ToolField label={copy.qualityLabel(quality)}>
                    <input
                      type="range"
                      min={40}
                      max={100}
                      value={quality}
                      onChange={(e) => setQuality(Number(e.target.value))}
                      className="w-full accent-[var(--pt-accent)]"
                    />
                  </ToolField>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--pt-border-subtle)] pt-3">
                  <ToolBadge tone="neutral">
                    {copy.estimatedFrames(plannedTimestamps.length)}
                  </ToolBadge>

                  {video.browserPlayable && (
                    <ToolButton
                      variant="secondary"
                      size="sm"
                      disabled={job.running}
                      onClick={() =>
                        runExtraction([
                          Math.max(0, videoRef.current?.currentTime ?? currentTime),
                        ])
                      }
                    >
                      <Camera className="h-3.5 w-3.5" />
                      <span>{copy.snapCurrentBtn}</span>
                    </ToolButton>
                  )}
                </div>

                <VideoProgressPanel
                  running={job.running}
                  progress={job.progress}
                  error={job.error}
                  onCancel={job.cancel}
                />
              </div>
            </ToolPanel>

            <ToolPanel
              className="lg:col-span-7"
              eyebrow={copy.eyebrow}
              title={video.name}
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
                      onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                      className="max-h-[42svh] w-full object-contain"
                    />
                  </div>
                )}

                {video.duration > 0 && mode !== 'single' && (
                  <VideoTimelineRange
                    duration={video.duration}
                    start={startSec}
                    end={endSec}
                    currentTime={currentTime}
                    onChange={(s, e) => {
                      setStartSec(s)
                      setEndSec(e)
                    }}
                    onSeek={(t) => {
                      if (videoRef.current) videoRef.current.currentTime = t
                    }}
                  />
                )}
              </div>
            </ToolPanel>
          </div>

          {job.result && job.result.frames.length > 0 && (
            <ToolPanel
              eyebrow={copy.galleryEyebrow}
              title={copy.galleryTitle(job.result.frames.length)}
              actions={
                <div className="flex flex-wrap items-center gap-2">
                  <EngineResultBadge engine={job.result.engine} />
                  <ToolButton
                    variant="primary"
                    size="sm"
                    onClick={handleDownloadZip}
                    disabled={zipping}
                  >
                    <Archive className="h-3.5 w-3.5" />
                    <span>{zipping ? copy.zipping : copy.downloadZip}</span>
                  </ToolButton>
                </div>
              }
            >
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
                {job.result.frames.map((frame) => (
                  <div
                    key={frame.filename}
                    className="overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)]"
                    style={{ borderRadius: 'var(--pt-radius-input)' }}
                  >
                    <div className="aspect-video overflow-hidden bg-black/85">
                      <img
                        src={frame.url}
                        alt={frame.filename}
                        loading="lazy"
                        className="h-full w-full object-contain"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-1 px-2 py-1.5">
                      <div className="min-w-0">
                        <div className="truncate pt-mono text-[0.75rem] font-bold text-[var(--pt-ink)]">
                          #{frame.index} · {formatTimestamp(frame.timestamp)}
                        </div>
                        <div className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                          {formatBytes(frame.blob.size)}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => downloadBlob(frame.blob, frame.filename)}
                        className="cursor-pointer border border-[var(--pt-border-subtle)] p-1 text-[var(--pt-ink)] hover:border-[var(--pt-accent)] hover:text-[var(--pt-accent)]"
                        title={copy.downloadOne}
                      >
                        <Download className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </ToolPanel>
          )}
        </>
      )}
    </div>
  )
}
