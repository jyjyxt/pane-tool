import { Music } from 'lucide-react'
import { useRef, useState } from 'react'
import {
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
import { VideoTimelineRange } from '#/tools/video/VideoTimelineRange'
import {
  AUDIO_FORMAT_META,
  type AudioOutputFormat,
} from '#/tools/video/types'
import { useLoadedVideo } from '#/tools/video/useLoadedVideo'
import { runVideoJob, useVideoJob } from '#/tools/video/videoPipeline'

interface AudioExtractCopy {
  eyebrow: string
  title: string
  extractBtn: string
  formatLabel: string
  bitrateLabel: string
  losslessNote: string
  mp3Note: string
  trimToggle: string
  previewEyebrow: string
  previewTitle: string
}

const AUDIO_EXTRACT_COPY: Record<LocaleId, AudioExtractCopy> = {
  en: {
    eyebrow: 'Audio Extractor',
    title: 'Extract Audio from Video',
    extractBtn: 'Extract Audio',
    formatLabel: 'Audio Format',
    bitrateLabel: 'Audio Bitrate',
    losslessNote: 'WAV exports uncompressed 16-bit PCM directly via WebCodecs.',
    mp3Note: 'MP3 encoding automatically uses FFmpeg.wasm (libmp3lame) in Auto mode.',
    trimToggle: 'Extract only a selected time range',
    previewEyebrow: 'Source Video',
    previewTitle: 'Playback & Range Selection',
  },
  'zh-CN': {
    eyebrow: '音轨提取',
    title: '视频提取音频 (Video to Audio)',
    extractBtn: '提取音频',
    formatLabel: '输出音频格式',
    bitrateLabel: '音频码率',
    losslessNote: 'WAV 走 WebCodecs 导出无损 16-bit PCM，无需加载额外编码器。',
    mp3Note: '智能模式下导出 MP3 会自动调用 FFmpeg (libmp3lame) 完成编码。',
    trimToggle: '仅提取指定时间片段的音频',
    previewEyebrow: '源视频',
    previewTitle: '播放与片段截取',
  },
  ja: {
    eyebrow: '音声抽出',
    title: '動画から音声を抽出',
    extractBtn: '音声を抽出',
    formatLabel: '音声フォーマット',
    bitrateLabel: 'ビットレート',
    losslessNote: 'WAV は WebCodecs で無圧縮 16-bit PCM として高速書き出しされます。',
    mp3Note: 'MP3 書き出し時は自動モードで FFmpeg (libmp3lame) が使用されます。',
    trimToggle: '指定した区間のみ抽出する',
    previewEyebrow: '元動画',
    previewTitle: '再生と範囲選択',
  },
}

export function VideoToAudioTool() {
  const copy = useLocalizedCopy(AUDIO_EXTRACT_COPY)
  const job = useVideoJob()
  const videoRef = useRef<HTMLVideoElement>(null)

  const [audioFormat, setAudioFormat] = useState<AudioOutputFormat>('wav')
  const [bitrateKbps, setBitrateKbps] = useState(192)
  const [useTrim, setUseTrim] = useState(false)
  const [startSec, setStartSec] = useState(0)
  const [endSec, setEndSec] = useState(3)
  const [currentTime, setCurrentTime] = useState(0)

  const { video, handleFile, clear } = useLoadedVideo((loaded) => {
    job.cancel()
    job.clearResult()
    setUseTrim(false)
    setStartSec(0)
    setEndSec(loaded.duration > 0 ? loaded.duration : 10)
    setCurrentTime(0)
  })

  const handleExtract = () => {
    if (!video) return
    void job.execute(({ engineMode, signal, onProgress }) =>
      runVideoJob(
        video.file,
        {
          audioOnly: true,
          audioFormat,
          audioBitrate: audioFormat === 'wav' ? undefined : bitrateKbps * 1000,
          trim: useTrim && video.duration > 0 ? { start: startSec, end: endSec } : undefined,
          filenameSuffix: '-audio',
        },
        { engineMode, signal, onProgress },
      ),
    )
  }

  return (
    <div className="space-y-5">
      <VideoDropzone
        onFile={(file) => {
          job.cancel()
          job.clearResult()
          void handleFile(file)
        }}
        compact={Boolean(video)}
        currentVideo={video}
        onClear={() => {
          job.cancel()
          job.clearResult()
          clear()
          setUseTrim(false)
        }}
      />

      {video && (
        <>
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <ToolPanel
              className="lg:col-span-5"
              eyebrow={copy.eyebrow}
              title={copy.title}
              actions={
                <ToolButton
                  variant="primary"
                  size="sm"
                  onClick={handleExtract}
                  disabled={job.running}
                >
                  <Music className="h-3.5 w-3.5" />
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

                <ToolField label={copy.formatLabel}>
                  <ToolSelect
                    value={audioFormat}
                    onChange={(e) => setAudioFormat(e.target.value as AudioOutputFormat)}
                  >
                    {(Object.keys(AUDIO_FORMAT_META) as AudioOutputFormat[]).map((key) => (
                      <option key={key} value={key}>
                        {AUDIO_FORMAT_META[key].label}
                      </option>
                    ))}
                  </ToolSelect>
                </ToolField>

                {audioFormat !== 'wav' && (
                  <ToolField label={copy.bitrateLabel}>
                    <ToolSelect
                      value={String(bitrateKbps)}
                      onChange={(e) => setBitrateKbps(Number(e.target.value))}
                    >
                      <option value="96">96 kbps (Voice / Compact)</option>
                      <option value="128">128 kbps (Standard)</option>
                      <option value="192">192 kbps (High Quality)</option>
                      <option value="320">320 kbps (Maximum)</option>
                    </ToolSelect>
                  </ToolField>
                )}

                {video.duration > 0 && (
                  <label className="flex cursor-pointer items-center gap-2 pt-mono text-xs text-[var(--pt-ink)]">
                    <input
                      type="checkbox"
                      checked={useTrim}
                      onChange={(e) => setUseTrim(e.target.checked)}
                      className="h-4 w-4 accent-[var(--pt-accent)]"
                    />
                    <span>{copy.trimToggle}</span>
                  </label>
                )}

                <p className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                  {audioFormat === 'wav' ? copy.losslessNote : copy.mp3Note}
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
                      className="max-h-[300px] w-full object-contain"
                    />
                  </div>
                )}

                {useTrim && video.duration > 0 && (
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

          {job.result && (
            <VideoOutputCard
              result={job.result}
              originalSize={video.size}
              mediaKind="audio"
            />
          )}
        </>
      )}
    </div>
  )
}
