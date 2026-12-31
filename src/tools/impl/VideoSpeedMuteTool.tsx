import { Gauge, Sparkles, Upload, VolumeX } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import {
  StatTile,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolSelect,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { VideoDropzone } from '#/tools/video/VideoDropzone'
import {
  VideoEngineSelector,
  VideoProgressPanel,
} from '#/tools/video/VideoEngineBar'
import { VideoOutputCard } from '#/tools/video/VideoOutputCard'
import type { VideoContainerFormat } from '#/tools/video/types'
import { useLoadedVideo } from '#/tools/video/useLoadedVideo'
import { useVideoStageInput } from '#/tools/video/useVideoStageInput'
import { runVideoJob, useVideoJob } from '#/tools/video/videoPipeline'
import { formatDuration } from '#/tools/video/videoUtils'

const SPEED_PRESETS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4] as const

interface SpeedMuteCopy {
  eyebrow: string
  title: string
  exportBtn: string
  speedLabel: (s: number) => string
  muteToggle: string
  muteOnlyFastHint: string
  speedFfmpegHint: string
  formatLabel: string
  originalDur: string
  projectedDur: string
  previewEyebrow: string
  previewTitle: string
}

const SPEED_MUTE_COPY: Record<LocaleId, SpeedMuteCopy> = {
  en: {
    eyebrow: 'Speed & Audio',
    title: 'Playback Speed & Mute Video',
    exportBtn: 'Process Video',
    speedLabel: (s) => `Playback Speed: ${s.toFixed(2).replace(/\.00$/, '')}×`,
    muteToggle: 'Remove audio track completely (Mute)',
    muteOnlyFastHint: 'Mute-only at 1× runs near-instantly via WebCodecs stream copy.',
    speedFfmpegHint:
      'Speed changes automatically use FFmpeg to keep video & pitch-preserved audio in sync.',
    formatLabel: 'Output Format',
    originalDur: 'Original Duration',
    projectedDur: 'New Duration',
    previewEyebrow: 'Live Speed Preview',
    previewTitle: 'Preview at Target Speed',
  },
  'zh-CN': {
    eyebrow: '变速与静音',
    title: '视频变速与一键消音',
    exportBtn: '开始处理',
    speedLabel: (s) => `播放倍速：${s.toFixed(2).replace(/\.00$/, '')}×`,
    muteToggle: '完全移除音轨（一键静音）',
    muteOnlyFastHint: '原速（1×）仅去音轨时走 WebCodecs 流直拷，几乎瞬间完成。',
    speedFfmpegHint: '调整倍速时将自动切换至 FFmpeg 引擎，保证音画同步与音调平滑。',
    formatLabel: '输出格式',
    originalDur: '原始时长',
    projectedDur: '变速后预计时长',
    previewEyebrow: '实时倍速预览',
    previewTitle: '按目标倍速试播',
  },
  ja: {
    eyebrow: '再生速度・ミュート',
    title: '動画の倍速変更と音声削除',
    exportBtn: '処理を開始',
    speedLabel: (s) => `再生速度: ${s.toFixed(2).replace(/\.00$/, '')}×`,
    muteToggle: '音声トラックを完全に削除（ミュート）',
    muteOnlyFastHint: '等倍（1×）の音声削除のみは WebCodecs で高速処理されます。',
    speedFfmpegHint: '速度変更時は音ズレ防止のため自動的に FFmpeg エンジンを使用します。',
    formatLabel: '出力形式',
    originalDur: '元の長さ',
    projectedDur: '変換後の長さ',
    previewEyebrow: 'ライブプレビュー',
    previewTitle: '指定速度でプレビュー',
  },
}

export function VideoSpeedMuteTool() {
  const copy = useLocalizedCopy(SPEED_MUTE_COPY)
  const job = useVideoJob()
  const videoRef = useRef<HTMLVideoElement>(null)

  const [speed, setSpeed] = useState(1.5)
  const [mute, setMute] = useState(false)
  const [format, setFormat] = useState<VideoContainerFormat>('mp4')

  const { video, handleFile, clear } = useLoadedVideo(() => {
    job.clearResult()
  })

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = speed
      videoRef.current.muted = mute
    }
  }, [speed, mute, video])

  const isSpeedChanged = Math.abs(speed - 1) > 0.001
  const canExport = isSpeedChanged || mute

  const handleExport = () => {
    if (!video || !canExport) return
    const suffix = isSpeedChanged
      ? `-${speed}x${mute ? '-muted' : ''}`
      : '-muted'

    void job.execute(({ engineMode, signal, onProgress }) =>
      runVideoJob(
        video.file,
        {
          format,
          speed,
          mute,
          fastCopy: !isSpeedChanged && mute,
          quality: isSpeedChanged ? 'high' : undefined,
          filenameSuffix: suffix,
        },
        { engineMode, signal, onProgress },
      ),
    )
  }

  const stage = useVideoStageInput({
    onFile: handleFile,
    hasVideo: Boolean(video),
  })

  const speedDisplay = `${speed.toFixed(2).replace(/\.00$/, '')}×`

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
            <Gauge className="h-8 w-8" />
          </div>
          <div className="text-lg font-extrabold tracking-tight text-[var(--pt-ink)]">
            {stage.stageCopy.dropOverlay}
          </div>
        </div>
      )}

      {/* STATE 1: EMPTY — Speed & Mute Deck */}
      {!video && (
        <div className="flex flex-col items-center gap-4 px-2 py-2 lg:my-auto">
          <div className="hidden w-full max-w-[1200px] grid-cols-[minmax(0,1.15fr)_auto_minmax(0,1fr)] items-center gap-4 lg:grid">
            {/* LEFT CARD — Speedometer & Audio Monitor */}
            <button
              type="button"
              onClick={stage.openFilePicker}
              className="group relative flex cursor-pointer flex-col overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 text-left shadow-[var(--pt-shadow-card)] transition-all hover:border-[var(--pt-accent)] hover:shadow-md"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  <Gauge className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  {copy.eyebrow}
                </span>
                <span className="rounded bg-[var(--pt-surface-alt)] px-2 py-0.5 pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink-muted)] uppercase">
                  {mute ? 'MUTED' : 'AUDIO ON'}
                </span>
              </div>

              <div
                className="flex aspect-[16/10] w-full flex-col items-center justify-between border border-white/10 bg-[#12151e] p-4"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <div className="flex w-full items-center justify-between pt-mono text-[0.75rem] text-white/55">
                  <span>00:30 → {formatDuration(30 / Math.max(0.1, speed))}</span>
                  <span>{mute ? 'NO AUDIO' : 'PITCH SYNC'}</span>
                </div>

                <div className="flex flex-col items-center gap-1">
                  <span className="pt-mono text-4xl font-black tracking-tight text-white tabular-nums">
                    {speedDisplay}
                  </span>
                  <span className="pt-mono text-[0.75rem] text-white/60">
                    {stage.stageCopy.dropHint}
                  </span>
                </div>

                <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full bg-[var(--pt-accent)] transition-all"
                    style={{ width: `${Math.min(100, (speed / 4) * 100)}%` }}
                  />
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between pt-mono text-xs text-[var(--pt-ink-muted)]">
                <span>0.25× – 4× · ONE-CLICK MUTE</span>
                <span className="font-semibold text-[var(--pt-accent)]">
                  {stage.stageCopy.uploadVideo} →
                </span>
              </div>
            </button>

            {/* CENTER BUS */}
            <div className="flex flex-col items-center gap-2 px-1">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-accent)] shadow-sm">
                {mute && !isSpeedChanged ? (
                  <VolumeX className="h-4 w-4" />
                ) : (
                  <Gauge className="h-4 w-4" />
                )}
              </div>
              <span className="rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5 pt-mono text-[0.75rem] font-bold tracking-wider text-[var(--pt-ink-soft)] uppercase">
                {speedDisplay}{mute ? ' · MUTE' : ''}
              </span>
            </div>

            {/* RIGHT CARD — Speed & Mute Cartridge */}
            <div
              className="flex flex-col justify-between gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 shadow-[var(--pt-shadow-card)]"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <ToolField label={copy.speedLabel(speed)}>
                <div className="space-y-2">
                  <input
                    type="range"
                    min={0.25}
                    max={4}
                    step={0.05}
                    value={speed}
                    onChange={(e) => setSpeed(Number(e.target.value))}
                    className="w-full accent-[var(--pt-accent)]"
                  />
                  <div className="flex flex-wrap gap-1">
                    {SPEED_PRESETS.map((preset) => (
                      <ToolButton
                        key={preset}
                        variant={Math.abs(speed - preset) < 0.01 ? 'primary' : 'ghost'}
                        size="sm"
                        onClick={() => setSpeed(preset)}
                      >
                        {preset}×
                      </ToolButton>
                    ))}
                  </div>
                </div>
              </ToolField>

              <label className="flex cursor-pointer items-center gap-2 pt-mono text-xs text-[var(--pt-ink)]">
                <input
                  type="checkbox"
                  checked={mute}
                  onChange={(e) => setMute(e.target.checked)}
                  className="h-4 w-4 accent-[var(--pt-accent)]"
                />
                <span>{copy.muteToggle}</span>
              </label>

              <div className="grid grid-cols-3 gap-1.5">
                {(['mp4', 'webm', 'mov'] as VideoContainerFormat[]).map((fmt) => (
                  <ToolButton
                    key={fmt}
                    size="sm"
                    variant={format === fmt ? 'primary' : 'secondary'}
                    onClick={() => setFormat(fmt)}
                  >
                    {fmt.toUpperCase()}
                  </ToolButton>
                ))}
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
              <Gauge className="h-7 w-7 text-[var(--pt-accent)]" />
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

      {/* STATE 2: ACTIVE — Video Loaded Speed & Mute */}
      {video && (
        <>
          <VideoDropzone
            onFile={handleFile}
            compact
            currentVideo={video}
            onClear={() => {
              clear()
              job.clearResult()
            }}
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <StatTile
              label={copy.originalDur}
              value={formatDuration(video.duration)}
            />
            <StatTile
              label={copy.projectedDur}
              value={formatDuration(video.duration / Math.max(0.1, speed))}
            />
          </div>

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
                  disabled={job.running || !canExport}
                >
                  {mute && !isSpeedChanged ? (
                    <VolumeX className="h-3.5 w-3.5" />
                  ) : (
                    <Gauge className="h-3.5 w-3.5" />
                  )}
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

                <ToolField label={copy.speedLabel(speed)}>
                  <div className="space-y-2">
                    <input
                      type="range"
                      min={0.25}
                      max={4}
                      step={0.05}
                      value={speed}
                      onChange={(e) => setSpeed(Number(e.target.value))}
                      className="w-full accent-[var(--pt-accent)]"
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {SPEED_PRESETS.map((preset) => (
                        <ToolButton
                          key={preset}
                          variant={Math.abs(speed - preset) < 0.01 ? 'primary' : 'ghost'}
                          size="sm"
                          onClick={() => setSpeed(preset)}
                        >
                          {preset}×
                        </ToolButton>
                      ))}
                    </div>
                  </div>
                </ToolField>

                <label className="flex cursor-pointer items-center gap-2 pt-mono text-xs text-[var(--pt-ink)]">
                  <input
                    type="checkbox"
                    checked={mute}
                    onChange={(e) => setMute(e.target.checked)}
                    className="h-4 w-4 accent-[var(--pt-accent)]"
                  />
                  <span>{copy.muteToggle}</span>
                </label>

                <ToolField label={copy.formatLabel}>
                  <ToolSelect
                    size="sm"
                    value={format}
                    onChange={(e) => setFormat(e.target.value as VideoContainerFormat)}
                  >
                    <option value="mp4">MP4</option>
                    <option value="webm">WebM</option>
                    <option value="mov">MOV</option>
                  </ToolSelect>
                </ToolField>

                <p className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                  {isSpeedChanged ? copy.speedFfmpegHint : copy.muteOnlyFastHint}
                </p>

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
              eyebrow={copy.previewEyebrow}
              title={copy.previewTitle}
            >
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
                    className="max-h-[44svh] w-full object-contain"
                  />
                </div>
              )}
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
