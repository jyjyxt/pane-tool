import { Gauge, VolumeX } from 'lucide-react'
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

  return (
    <div className="space-y-5">
      <VideoDropzone
        onFile={handleFile}
        compact={Boolean(video)}
        currentVideo={video}
        onClear={() => {
          clear()
          job.clearResult()
        }}
      />

      {video && (
        <>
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
                    value={format}
                    onChange={(e) => setFormat(e.target.value as VideoContainerFormat)}
                  >
                    <option value="mp4">MP4</option>
                    <option value="webm">WebM</option>
                    <option value="mov">MOV</option>
                  </ToolSelect>
                </ToolField>

                <p className="pt-mono text-[11px] text-[var(--pt-ink-muted)]">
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
                    className="max-h-[360px] w-full object-contain"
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
