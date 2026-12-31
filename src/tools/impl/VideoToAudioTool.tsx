import { Music, Sparkles, Upload } from 'lucide-react'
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
import { useVideoStageInput } from '#/tools/video/useVideoStageInput'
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

  const stage = useVideoStageInput({
    onFile: (file) => {
      job.cancel()
      job.clearResult()
      return handleFile(file)
    },
    hasVideo: Boolean(video),
  })

  const audioFormatKeys = Object.keys(AUDIO_FORMAT_META) as AudioOutputFormat[]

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
            <Music className="h-8 w-8" />
          </div>
          <div className="text-lg font-extrabold tracking-tight text-[var(--pt-ink)]">
            {stage.stageCopy.dropOverlay}
          </div>
        </div>
      )}

      {/* STATE 1: EMPTY — Audio Extractor Deck */}
      {!video && (
        <div className="flex flex-col items-center gap-4 px-2 py-2 lg:my-auto">
          <div className="hidden w-full max-w-[1200px] grid-cols-[minmax(0,1.15fr)_auto_minmax(0,1fr)] items-center gap-4 lg:grid">
            {/* LEFT CARD — Waveform Monitor */}
            <button
              type="button"
              onClick={stage.openFilePicker}
              className="group relative flex cursor-pointer flex-col overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 text-left shadow-[var(--pt-shadow-card)] transition-all hover:border-[var(--pt-accent)] hover:shadow-md"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  <Music className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  {copy.eyebrow}
                </span>
                <span className="rounded bg-[var(--pt-surface-alt)] px-2 py-0.5 pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink-muted)] uppercase">
                  {audioFormat === 'wav' ? '16-BIT PCM' : `${bitrateKbps} KBPS`}
                </span>
              </div>

              <div
                className="flex aspect-[16/10] w-full flex-col justify-between border border-white/10 bg-[#12151e] p-4"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <div className="flex items-center justify-between pt-mono text-[0.75rem] text-white/55">
                  <span>STEREO TRACK</span>
                  <span>48 kHz</span>
                </div>

                {/* Stylized Audio Waveform Bars */}
                <div className="flex h-20 items-center justify-center gap-1.5 px-2">
                  {[28, 52, 74, 42, 88, 96, 62, 48, 82, 92, 58, 36, 70, 84, 50, 32, 60, 44].map(
                    (h, idx) => (
                      <span
                        key={idx}
                        className="w-1.5 rounded-full bg-[var(--pt-accent)]/85 transition-all"
                        style={{ height: `${h}%`, opacity: 0.45 + (h / 100) * 0.55 }}
                      />
                    ),
                  )}
                </div>

                <div className="flex items-center justify-between pt-mono text-[0.75rem] text-white/60">
                  <span>{stage.stageCopy.dropHint}</span>
                  <span className="text-[var(--pt-accent)]">.{audioFormat.toUpperCase()}</span>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between pt-mono text-xs text-[var(--pt-ink-muted)]">
                <span>MP4 · WEBM · MOV · MKV</span>
                <span className="font-semibold text-[var(--pt-accent)]">
                  {stage.stageCopy.uploadVideo} →
                </span>
              </div>
            </button>

            {/* CENTER BUS */}
            <div className="flex flex-col items-center gap-2 px-1">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-accent)] shadow-sm">
                <Music className="h-4 w-4" />
              </div>
              <span className="rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5 pt-mono text-[0.75rem] font-bold tracking-wider text-[var(--pt-ink-soft)] uppercase">
                VIDEO → {audioFormat.toUpperCase()}
              </span>
            </div>

            {/* RIGHT CARD — Audio Spec Cartridge */}
            <div
              className="flex flex-col justify-between gap-3.5 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 shadow-[var(--pt-shadow-card)]"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="space-y-2">
                <span className="pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  {copy.formatLabel}
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {audioFormatKeys.map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setAudioFormat(key)}
                      className={`cursor-pointer border px-2.5 py-2 text-left text-xs font-bold transition-all ${
                        audioFormat === key
                          ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                          : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)] hover:border-[var(--pt-border-strong)]'
                      }`}
                      style={{ borderRadius: 'var(--pt-radius-input)' }}
                    >
                      {AUDIO_FORMAT_META[key].label}
                    </button>
                  ))}
                </div>
              </div>

              {audioFormat !== 'wav' && (
                <div className="space-y-1.5">
                  <span className="pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                    {copy.bitrateLabel}
                  </span>
                  <div className="grid grid-cols-4 gap-1.5">
                    {[96, 128, 192, 320].map((kbps) => (
                      <button
                        key={kbps}
                        type="button"
                        onClick={() => setBitrateKbps(kbps)}
                        className={`cursor-pointer border py-1.5 pt-mono text-xs font-bold transition-colors ${
                          bitrateKbps === kbps
                            ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-ink)]'
                            : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-muted)]'
                        }`}
                        style={{ borderRadius: 'var(--pt-radius-input)' }}
                      >
                        {kbps}k
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <p className="border-t border-[var(--pt-border-subtle)] pt-2 pt-mono text-xs text-[var(--pt-ink-muted)]">
                {audioFormat === 'wav' ? copy.losslessNote : copy.mp3Note}
              </p>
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
              <Music className="h-7 w-7 text-[var(--pt-accent)]" />
              <div className="text-sm font-bold text-[var(--pt-ink)]">{stage.stageCopy.dropHint}</div>
            </button>
            <div className="grid grid-cols-2 gap-1.5">
              {audioFormatKeys.map((key) => (
                <ToolButton
                  key={key}
                  size="sm"
                  variant={audioFormat === key ? 'primary' : 'secondary'}
                  onClick={() => setAudioFormat(key)}
                >
                  {key.toUpperCase()}
                </ToolButton>
              ))}
            </div>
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

      {/* STATE 2: ACTIVE — Loaded Video Audio Extractor */}
      {video && (
        <>
          <VideoDropzone
            onFile={(file) => {
              job.cancel()
              job.clearResult()
              void handleFile(file)
            }}
            compact
            currentVideo={video}
            onClear={() => {
              job.cancel()
              job.clearResult()
              clear()
              setUseTrim(false)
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
                    size="sm"
                    value={audioFormat}
                    onChange={(e) => setAudioFormat(e.target.value as AudioOutputFormat)}
                  >
                    {audioFormatKeys.map((key) => (
                      <option key={key} value={key}>
                        {AUDIO_FORMAT_META[key].label}
                      </option>
                    ))}
                  </ToolSelect>
                </ToolField>

                {audioFormat !== 'wav' && (
                  <ToolField label={copy.bitrateLabel}>
                    <ToolSelect
                      size="sm"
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
                      className="max-h-[42svh] w-full object-contain"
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
