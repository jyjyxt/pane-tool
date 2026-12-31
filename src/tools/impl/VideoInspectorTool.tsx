import { Download, Grid2X2, Info, Sparkles, Upload } from 'lucide-react'
import { useEffect, useState } from 'react'
import {
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolSelect,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { ImageFormatPicker } from '#/tools/image/ImageFormatPicker'
import { VideoDropzone } from '#/tools/video/VideoDropzone'
import {
  EngineResultBadge,
  VideoProgressPanel,
} from '#/tools/video/VideoEngineBar'
import type {
  FrameImageFormat,
  VideoProbeInfo,
} from '#/tools/video/types'
import { useLoadedVideo } from '#/tools/video/useLoadedVideo'
import { useVideoStageInput } from '#/tools/video/useVideoStageInput'
import {
  captureVideoCanvases,
  probeVideoFile,
  useVideoJob,
} from '#/tools/video/videoPipeline'
import {
  buildOutputFilename,
  downloadBlob,
  formatBitrate,
  formatBytes,
  formatDuration,
  renderContactSheetBlob,
} from '#/tools/video/videoUtils'

interface InspectorCopy {
  container: string
  duration: string
  fileSize: string
  overallBitrate: string
  streamsEyebrow: string
  streamsTitle: string
  videoTrack: string
  audioTrack: string
  noVideoTracks: string
  noAudioTracks: string
  codec: string
  resolution: string
  fps: string
  bitrate: string
  rotation: string
  colorSpace: string
  channels: string
  sampleRate: string
  decodable: string
  yes: string
  no: string
  tagsEyebrow: string
  tagsTitle: string
  noTags: string
  sheetEyebrow: string
  sheetTitle: string
  generateSheet: string
  downloadSheet: string
  gridLayout: string
  tileWidth: string
  format: string
  showTimestamps: string
  showHeader: string
}

const INSPECTOR_COPY: Record<LocaleId, InspectorCopy> = {
  en: {
    container: 'Container',
    duration: 'Duration',
    fileSize: 'File Size',
    overallBitrate: 'Overall Bitrate',
    streamsEyebrow: 'Media Streams',
    streamsTitle: 'Video & Audio Track Details',
    videoTrack: 'Video Track',
    audioTrack: 'Audio Track',
    noVideoTracks: 'No video tracks detected.',
    noAudioTracks: 'No audio tracks detected.',
    codec: 'Codec',
    resolution: 'Resolution',
    fps: 'Frame Rate',
    bitrate: 'Bitrate',
    rotation: 'Rotation',
    colorSpace: 'Color Space',
    channels: 'Channels',
    sampleRate: 'Sample Rate',
    decodable: 'WebCodecs Decode',
    yes: 'Supported',
    no: 'Fallback Needed',
    tagsEyebrow: 'Embedded Metadata',
    tagsTitle: 'Container Tags',
    noTags: 'No descriptive metadata tags found in container.',
    sheetEyebrow: 'Contact Sheet',
    sheetTitle: 'Thumbnail Grid Generator',
    generateSheet: 'Generate Sheet',
    downloadSheet: 'Download Sheet',
    gridLayout: 'Grid Layout (Cols × Rows)',
    tileWidth: 'Thumbnail Width',
    format: 'Image Format',
    showTimestamps: 'Overlay timestamp badges',
    showHeader: 'Include file header banner',
  },
  'zh-CN': {
    container: '封装容器',
    duration: '总时长',
    fileSize: '文件大小',
    overallBitrate: '总码率',
    streamsEyebrow: '媒体流解析',
    streamsTitle: '视频与音频轨道详情',
    videoTrack: '视频轨',
    audioTrack: '音频轨',
    noVideoTracks: '未检测到视频轨道。',
    noAudioTracks: '未检测到音频轨道（静音视频）。',
    codec: '编码格式',
    resolution: '分辨率',
    fps: '帧率',
    bitrate: '码率',
    rotation: '旋转元数据',
    colorSpace: '色彩空间',
    channels: '声道数',
    sampleRate: '采样率',
    decodable: 'WebCodecs 解码',
    yes: '原生支持',
    no: '需兼容引擎',
    tagsEyebrow: '内嵌元数据',
    tagsTitle: '容器标签信息',
    noTags: '该视频容器内未包含描述性元数据标签。',
    sheetEyebrow: '缩略图拼图',
    sheetTitle: '视频雪碧图 / Contact Sheet 生成',
    generateSheet: '生成缩略图拼图',
    downloadSheet: '下载拼图',
    gridLayout: '网格布局（列 × 行）',
    tileWidth: '单格宽度',
    format: '导出格式',
    showTimestamps: '在每格右下角标注时间戳',
    showHeader: '顶部包含文件名与参数栏',
  },
  ja: {
    container: 'コンテナ',
    duration: '再生時間',
    fileSize: 'ファイルサイズ',
    overallBitrate: '総ビットレート',
    streamsEyebrow: 'ストリーム情報',
    streamsTitle: '映像・音声トラック詳細',
    videoTrack: '映像トラック',
    audioTrack: '音声トラック',
    noVideoTracks: '映像トラックは検出されませんでした。',
    noAudioTracks: '音声トラックはありません。',
    codec: 'コーデック',
    resolution: '解像度',
    fps: 'フレームレート',
    bitrate: 'ビットレート',
    rotation: '回転メタデータ',
    colorSpace: '色空間',
    channels: 'チャンネル',
    sampleRate: 'サンプルレート',
    decodable: 'WebCodecs デコード',
    yes: '対応',
    no: '互換エンジン必要',
    tagsEyebrow: 'メタデータタグ',
    tagsTitle: 'コンテナタグ',
    noTags: 'コンテナ内にメタデータタグは含まれていません。',
    sheetEyebrow: 'コンタクトシート',
    sheetTitle: 'サムネイル一覧画像生成',
    generateSheet: 'シートを生成',
    downloadSheet: '画像を保存',
    gridLayout: 'グリッド（列 × 行）',
    tileWidth: 'サムネイル幅',
    format: '画像形式',
    showTimestamps: '各コマにタイムスタンプを表示',
    showHeader: '上部にファイル情報ヘッダーを追加',
  },
}

const GRID_OPTIONS = [
  { id: '3x3', cols: 3, rows: 3, label: '3 × 3 (9 frames)' },
  { id: '4x3', cols: 4, rows: 3, label: '4 × 3 (12 frames)' },
  { id: '4x4', cols: 4, rows: 4, label: '4 × 4 (16 frames)' },
  { id: '5x4', cols: 5, rows: 4, label: '5 × 4 (20 frames)' },
] as const

export function VideoInspectorTool() {
  const copy = useLocalizedCopy(INSPECTOR_COPY)
  const sheetJob = useVideoJob()

  const [probe, setProbe] = useState<VideoProbeInfo | null>(null)
  const [probing, setProbing] = useState(false)
  const [gridId, setGridId] = useState<(typeof GRID_OPTIONS)[number]['id']>('4x3')
  const [tileWidth, setTileWidth] = useState(320)
  const [sheetFormat, setSheetFormat] = useState<FrameImageFormat>('image/jpeg')
  const [showTimestamps, setShowTimestamps] = useState(true)
  const [showHeader, setShowHeader] = useState(true)

  const { video, handleFile, clear } = useLoadedVideo(() => {
    sheetJob.cancel()
    sheetJob.clearResult()
    setProbe(null)
  })

  useEffect(() => {
    if (!video) return
    let active = true
    setProbing(true)
    void probeVideoFile(video.file, video)
      .then((info) => {
        if (active) setProbe(info)
      })
      .finally(() => {
        if (active) setProbing(false)
      })
    return () => {
      active = false
    }
  }, [video])

  const handleGenerateSheet = () => {
    if (!video) return
    const grid = GRID_OPTIONS.find((g) => g.id === gridId) ?? GRID_OPTIONS[1]
    const totalFrames = grid.cols * grid.rows
    const duration = probe?.duration || video.duration || 1

    const timestamps = Array.from({ length: totalFrames }, (_, i) =>
      ((i + 0.5) / totalFrames) * duration,
    )

    void sheetJob.execute(async ({ signal, onProgress }) => {
      const startedAt = performance.now()
      const { canvases, engine } = await captureVideoCanvases(video, timestamps, {
        maxWidth: tileWidth,
        signal,
        onProgress: (ev) => onProgress({ ...ev, progress: ev.progress * 0.85 }),
      })

      const vTrack = probe?.videoTracks[0]
      const subtitleParts = [
        vTrack ? `${vTrack.width}×${vTrack.height}` : `${video.width}×${video.height}`,
        formatDuration(duration),
        formatBytes(video.size),
        vTrack?.codec ? vTrack.codec.toUpperCase() : '',
      ].filter(Boolean)

      const { blob } = await renderContactSheetBlob(canvases, {
        columns: grid.cols,
        tileWidth,
        headerTitle: showHeader ? video.name : undefined,
        headerSubtitle: showHeader ? subtitleParts.join('  ·  ') : undefined,
        showTimestamps,
        format: sheetFormat,
        quality: 0.92,
      })

      const actualMime = (blob.type || sheetFormat).toLowerCase()
      const ext = actualMime.includes('png')
        ? 'png'
        : actualMime.includes('webp')
          ? 'webp'
          : 'jpg'
      return {
        blob,
        url: URL.createObjectURL(blob),
        filename: buildOutputFilename(video.name, '-contact-sheet', ext),
        mimeType: actualMime,
        size: blob.size,
        engine,
        elapsedMs: Math.round(performance.now() - startedAt),
      }
    })
  }

  const stage = useVideoStageInput({
    onFile: (file) => {
      sheetJob.cancel()
      sheetJob.clearResult()
      return handleFile(file)
    },
    hasVideo: Boolean(video),
  })

  const activeGrid = GRID_OPTIONS.find((g) => g.id === gridId) ?? GRID_OPTIONS[1]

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
            <Info className="h-8 w-8" />
          </div>
          <div className="text-lg font-extrabold tracking-tight text-[var(--pt-ink)]">
            {stage.stageCopy.dropOverlay}
          </div>
        </div>
      )}

      {/* STATE 1: EMPTY — Media Inspector & Contact Sheet Deck */}
      {!video && (
        <div className="flex flex-col items-center gap-4 px-2 py-2 lg:my-auto">
          <div className="hidden w-full max-w-[1200px] grid-cols-[minmax(0,1.15fr)_auto_minmax(0,1fr)] items-center gap-4 lg:grid">
            {/* LEFT CARD — Stream Telemetry & Contact Sheet Preview */}
            <button
              type="button"
              onClick={stage.openFilePicker}
              className="group relative flex cursor-pointer flex-col overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 text-left shadow-[var(--pt-shadow-card)] transition-all hover:border-[var(--pt-accent)] hover:shadow-md"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  <Info className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  {copy.streamsEyebrow}
                </span>
                <span className="rounded bg-[var(--pt-surface-alt)] px-2 py-0.5 pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink-muted)]">
                  {activeGrid.cols}×{activeGrid.rows} SHEET
                </span>
              </div>

              <div
                className="flex aspect-[16/10] w-full flex-col justify-between border border-white/10 bg-[#12151e] p-3.5"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                {showHeader && (
                  <div className="flex items-center justify-between border-b border-white/10 pb-1.5 pt-mono text-[0.75rem] text-white/65">
                    <span>clip.mp4 · H.264 · 1920×1080</span>
                    <span>60 fps · AAC 48kHz</span>
                  </div>
                )}

                <div
                  className="grid flex-1 gap-1 py-2"
                  style={{
                    gridTemplateColumns: `repeat(${activeGrid.cols}, minmax(0, 1fr))`,
                    gridTemplateRows: `repeat(${activeGrid.rows}, minmax(0, 1fr))`,
                  }}
                >
                  {Array.from({ length: activeGrid.cols * activeGrid.rows }).map((_, idx) => (
                    <div
                      key={idx}
                      className="relative rounded-[2px] border border-white/15 bg-white/8"
                    >
                      {showTimestamps && (
                        <span className="absolute right-0.5 bottom-0.5 pt-mono text-[0.75rem] text-white/60">
                          0:{String(idx * 3).padStart(2, '0')}
                        </span>
                      )}
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between pt-mono text-[0.75rem] text-white/60">
                  <span>{stage.stageCopy.dropHint}</span>
                  <span className="text-[var(--pt-accent)]">CODEC · JSON · SHEET</span>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between pt-mono text-xs text-[var(--pt-ink-muted)]">
                <span>MEDIAINFO + CONTACT SHEET</span>
                <span className="font-semibold text-[var(--pt-accent)]">
                  {stage.stageCopy.uploadVideo} →
                </span>
              </div>
            </button>

            {/* CENTER BUS */}
            <div className="flex flex-col items-center gap-2 px-1">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-accent)] shadow-sm">
                <Grid2X2 className="h-4 w-4" />
              </div>
              <span className="rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5 pt-mono text-[0.75rem] font-bold tracking-wider text-[var(--pt-ink-soft)] uppercase">
                PROBE + {activeGrid.cols}×{activeGrid.rows}
              </span>
            </div>

            {/* RIGHT CARD — Contact Sheet Spec Cartridge */}
            <div
              className="flex flex-col justify-between gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 shadow-[var(--pt-shadow-card)]"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <ToolField label={copy.gridLayout}>
                <div className="grid grid-cols-2 gap-1.5">
                  {GRID_OPTIONS.map((g) => (
                    <ToolButton
                      key={g.id}
                      size="sm"
                      variant={gridId === g.id ? 'primary' : 'secondary'}
                      onClick={() => setGridId(g.id)}
                    >
                      {g.label}
                    </ToolButton>
                  ))}
                </div>
              </ToolField>

              <ToolField label={copy.format}>
                <ImageFormatPicker
                  value={sheetFormat}
                  onChange={setSheetFormat}
                  formats={['image/jpeg', 'image/png', 'image/webp']}
                  ariaLabel={copy.format}
                />
              </ToolField>

              <div className="space-y-1.5">
                <label className="flex cursor-pointer items-center gap-2 pt-mono text-xs text-[var(--pt-ink)]">
                  <input
                    type="checkbox"
                    checked={showTimestamps}
                    onChange={(e) => setShowTimestamps(e.target.checked)}
                    className="h-4 w-4 accent-[var(--pt-accent)]"
                  />
                  <span>{copy.showTimestamps}</span>
                </label>
                <label className="flex cursor-pointer items-center gap-2 pt-mono text-xs text-[var(--pt-ink)]">
                  <input
                    type="checkbox"
                    checked={showHeader}
                    onChange={(e) => setShowHeader(e.target.checked)}
                    className="h-4 w-4 accent-[var(--pt-accent)]"
                  />
                  <span>{copy.showHeader}</span>
                </label>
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
              <Info className="h-7 w-7 text-[var(--pt-accent)]" />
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

      {/* STATE 2: ACTIVE — Video Loaded Inspector & Contact Sheet */}
      {video && (
        <>
          <VideoDropzone
            onFile={(file) => {
              sheetJob.cancel()
              sheetJob.clearResult()
              void handleFile(file)
            }}
            compact
            currentVideo={video}
            onClear={() => {
              sheetJob.cancel()
              sheetJob.clearResult()
              clear()
              setProbe(null)
            }}
          />

          {probe && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatTile label={copy.container} value={probe.container} />
            <StatTile label={copy.duration} value={formatDuration(probe.duration)} />
            <StatTile label={copy.fileSize} value={formatBytes(probe.size)} />
            <StatTile
              label={copy.overallBitrate}
              value={formatBitrate(probe.overallBitrate)}
            />
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <ToolPanel
              className="lg:col-span-7"
              eyebrow={copy.streamsEyebrow}
              title={copy.streamsTitle}
              actions={
                <div className="flex items-center gap-2">
                  <EngineResultBadge engine={probe.probedBy} />
                  <CopyButton value={JSON.stringify(probe, null, 2)} />
                </div>
              }
            >
              <div className="space-y-4">
                {/* Video tracks */}
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 pt-mono text-xs font-bold tracking-[0.1em] text-[var(--pt-accent)] uppercase">
                    <Info className="h-3.5 w-3.5" />
                    <span>{copy.videoTrack}</span>
                  </div>
                  {probe.videoTracks.length === 0 ? (
                    <p className="text-xs text-[var(--pt-ink-muted)]">
                      {copy.noVideoTracks}
                    </p>
                  ) : (
                    probe.videoTracks.map((t) => (
                      <div
                        key={t.id}
                        className="grid grid-cols-2 gap-x-4 gap-y-2 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] p-3 pt-mono text-xs sm:grid-cols-3"
                        style={{ borderRadius: 'var(--pt-radius-input)' }}
                      >
                        <div>
                          <div className="text-[0.75rem] text-[var(--pt-ink-muted)]">
                            {copy.codec}
                          </div>
                          <div className="font-bold text-[var(--pt-ink)]">
                            {(t.codec ?? '—').toUpperCase()}
                            {t.codecDetail ? ` (${t.codecDetail})` : ''}
                          </div>
                        </div>
                        <div>
                          <div className="text-[0.75rem] text-[var(--pt-ink-muted)]">
                            {copy.resolution}
                          </div>
                          <div className="font-bold text-[var(--pt-ink)]">
                            {t.width} × {t.height}
                          </div>
                        </div>
                        <div>
                          <div className="text-[0.75rem] text-[var(--pt-ink-muted)]">
                            {copy.fps}
                          </div>
                          <div className="font-bold text-[var(--pt-ink)]">
                            {t.fps ? `${t.fps.toFixed(2)} fps` : '—'}
                            {t.isConstantFps === false ? ' (VFR)' : ''}
                          </div>
                        </div>
                        <div>
                          <div className="text-[0.75rem] text-[var(--pt-ink-muted)]">
                            {copy.bitrate}
                          </div>
                          <div className="font-bold text-[var(--pt-ink)]">
                            {formatBitrate(t.bitrate)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[0.75rem] text-[var(--pt-ink-muted)]">
                            {copy.rotation}
                          </div>
                          <div className="font-bold text-[var(--pt-ink)]">
                            {t.rotation}°
                          </div>
                        </div>
                        <div>
                          <div className="text-[0.75rem] text-[var(--pt-ink-muted)]">
                            {copy.decodable}
                          </div>
                          <ToolBadge tone={t.canDecode ? 'accent' : 'accent2'}>
                            {t.canDecode ? copy.yes : copy.no}
                          </ToolBadge>
                        </div>
                        {t.colorSpace && (
                          <div className="col-span-2 sm:col-span-3">
                            <div className="text-[0.75rem] text-[var(--pt-ink-muted)]">
                              {copy.colorSpace}
                            </div>
                            <div className="font-semibold text-[var(--pt-ink-soft)]">
                              {t.colorSpace}
                              {t.hdr ? ' · HDR' : ''}
                            </div>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>

                {/* Audio tracks */}
                <div className="space-y-2 border-t border-[var(--pt-border-subtle)] pt-3">
                  <div className="pt-mono text-xs font-bold tracking-[0.1em] text-[var(--pt-accent-2)] uppercase">
                    {copy.audioTrack}
                  </div>
                  {probe.audioTracks.length === 0 ? (
                    <p className="text-xs text-[var(--pt-ink-muted)]">
                      {copy.noAudioTracks}
                    </p>
                  ) : (
                    probe.audioTracks.map((t) => (
                      <div
                        key={t.id}
                        className="grid grid-cols-2 gap-x-4 gap-y-2 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] p-3 pt-mono text-xs sm:grid-cols-4"
                        style={{ borderRadius: 'var(--pt-radius-input)' }}
                      >
                        <div>
                          <div className="text-[0.75rem] text-[var(--pt-ink-muted)]">
                            {copy.codec}
                          </div>
                          <div className="font-bold text-[var(--pt-ink)]">
                            {(t.codec ?? '—').toUpperCase()}
                          </div>
                        </div>
                        <div>
                          <div className="text-[0.75rem] text-[var(--pt-ink-muted)]">
                            {copy.channels}
                          </div>
                          <div className="font-bold text-[var(--pt-ink)]">
                            {t.channels} ch
                          </div>
                        </div>
                        <div>
                          <div className="text-[0.75rem] text-[var(--pt-ink-muted)]">
                            {copy.sampleRate}
                          </div>
                          <div className="font-bold text-[var(--pt-ink)]">
                            {t.sampleRate > 0 ? `${t.sampleRate} Hz` : '—'}
                          </div>
                        </div>
                        <div>
                          <div className="text-[0.75rem] text-[var(--pt-ink-muted)]">
                            {copy.bitrate}
                          </div>
                          <div className="font-bold text-[var(--pt-ink)]">
                            {formatBitrate(t.bitrate)}
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Tags */}
                <div className="space-y-2 border-t border-[var(--pt-border-subtle)] pt-3">
                  <div className="pt-mono text-xs font-bold tracking-[0.1em] text-[var(--pt-ink-muted)] uppercase">
                    {copy.tagsTitle}
                  </div>
                  {Object.keys(probe.tags).length === 0 ? (
                    <p className="text-xs text-[var(--pt-ink-muted)]">{copy.noTags}</p>
                  ) : (
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {Object.entries(probe.tags).map(([k, v]) => (
                        <div
                          key={k}
                          className="border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-elevated)] px-2.5 py-1.5 pt-mono text-xs"
                          style={{ borderRadius: 'var(--pt-radius-input)' }}
                        >
                          <span className="text-[var(--pt-ink-muted)]">{k}: </span>
                          <span className="font-semibold text-[var(--pt-ink)]">{v}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </ToolPanel>

            {/* Contact Sheet Generator */}
            <ToolPanel
              className="lg:col-span-5"
              eyebrow={copy.sheetEyebrow}
              title={copy.sheetTitle}
              actions={
                <ToolButton
                  variant="primary"
                  size="sm"
                  onClick={handleGenerateSheet}
                  disabled={sheetJob.running || probing}
                >
                  <Grid2X2 className="h-3.5 w-3.5" />
                  <span>{copy.generateSheet}</span>
                </ToolButton>
              }
            >
              <div className="space-y-4">
                <ToolField label={copy.gridLayout}>
                  <ToolSelect
                    size="sm"
                    value={gridId}
                    onChange={(e) =>
                      setGridId(e.target.value as (typeof GRID_OPTIONS)[number]['id'])
                    }
                  >
                    {GRID_OPTIONS.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.label}
                      </option>
                    ))}
                  </ToolSelect>
                </ToolField>

                <div className="grid grid-cols-2 gap-3">
                  <ToolField label={copy.tileWidth}>
                    <ToolSelect
                      size="sm"
                      value={String(tileWidth)}
                      onChange={(e) => setTileWidth(Number(e.target.value))}
                    >
                      <option value="240">240 px</option>
                      <option value="320">320 px</option>
                      <option value="480">480 px</option>
                    </ToolSelect>
                  </ToolField>

                  <ToolField label={copy.format}>
                    <ImageFormatPicker
                      value={sheetFormat}
                      onChange={setSheetFormat}
                      formats={['image/jpeg', 'image/png', 'image/webp']}
                      ariaLabel={copy.format}
                    />
                  </ToolField>
                </div>

                <div className="space-y-2">
                  <label className="flex cursor-pointer items-center gap-2 pt-mono text-xs text-[var(--pt-ink)]">
                    <input
                      type="checkbox"
                      checked={showTimestamps}
                      onChange={(e) => setShowTimestamps(e.target.checked)}
                      className="h-4 w-4 accent-[var(--pt-accent)]"
                    />
                    <span>{copy.showTimestamps}</span>
                  </label>

                  <label className="flex cursor-pointer items-center gap-2 pt-mono text-xs text-[var(--pt-ink)]">
                    <input
                      type="checkbox"
                      checked={showHeader}
                      onChange={(e) => setShowHeader(e.target.checked)}
                      className="h-4 w-4 accent-[var(--pt-accent)]"
                    />
                    <span>{copy.showHeader}</span>
                  </label>
                </div>

                <VideoProgressPanel
                  running={sheetJob.running}
                  progress={sheetJob.progress}
                  error={sheetJob.error}
                  onCancel={sheetJob.cancel}
                />

                {sheetJob.result && (
                  <div className="space-y-2 border-t border-[var(--pt-border-subtle)] pt-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                        {formatBytes(sheetJob.result.size)}
                      </span>
                      <ToolButton
                        variant="secondary"
                        size="sm"
                        onClick={() =>
                          sheetJob.result &&
                          downloadBlob(sheetJob.result.blob, sheetJob.result.filename)
                        }
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>{copy.downloadSheet}</span>
                      </ToolButton>
                    </div>
                    <img
                      src={sheetJob.result.url}
                      alt={sheetJob.result.filename}
                      className="w-full border border-[var(--pt-border)]"
                      style={{ borderRadius: 'var(--pt-radius-input)' }}
                    />
                  </div>
                )}
              </div>
            </ToolPanel>
          </div>
          </>
          )}
        </>
      )}
    </div>
  )
}
