import { Sparkles } from 'lucide-react'
import { useRef, useState } from 'react'
import {
  ToolBadge,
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
import { useLoadedVideo } from '#/tools/video/useLoadedVideo'
import { createGifFromVideo, useVideoJob } from '#/tools/video/videoPipeline'

interface GifCopy {
  eyebrow: string
  title: string
  generateBtn: string
  widthLabel: string
  fpsLabel: (fps: number) => string
  colorsLabel: string
  loopForever: string
  frameEstimate: (n: number) => string
  previewEyebrow: string
  previewTitle: string
}

const GIF_COPY: Record<LocaleId, GifCopy> = {
  en: {
    eyebrow: 'Animated GIF',
    title: 'Video to GIF Converter',
    generateBtn: 'Create GIF',
    widthLabel: 'Output Width',
    fpsLabel: (fps) => `Frame Rate: ${fps} FPS`,
    colorsLabel: 'Palette Colors',
    loopForever: 'Loop infinitely',
    frameEstimate: (n) => `~${n} frames (capped at 240)`,
    previewEyebrow: 'Clip Selection',
    previewTitle: 'Choose Segment',
  },
  'zh-CN': {
    eyebrow: '动图制作',
    title: '视频转 GIF 动图',
    generateBtn: '生成 GIF',
    widthLabel: '输出宽度',
    fpsLabel: (fps) => `动图帧率：${fps} FPS`,
    colorsLabel: '调色板颜色数',
    loopForever: '无限循环播放',
    frameEstimate: (n) => `预计约 ${n} 帧（单次上限 240 帧）`,
    previewEyebrow: '片段选择',
    previewTitle: '选取导出片段',
  },
  ja: {
    eyebrow: 'GIF 生成',
    title: '動画から GIF 変換',
    generateBtn: 'GIF を作成',
    widthLabel: '出力幅',
    fpsLabel: (fps) => `フレームレート: ${fps} FPS`,
    colorsLabel: 'パレット色数',
    loopForever: '無限ループ再生',
    frameEstimate: (n) => `約 ${n} フレーム（最大240フレーム）`,
    previewEyebrow: '区間選択',
    previewTitle: '切り出し範囲を指定',
  },
}

export function VideoToGifTool() {
  const copy = useLocalizedCopy(GIF_COPY)
  const job = useVideoJob()
  const videoRef = useRef<HTMLVideoElement>(null)

  const [startSec, setStartSec] = useState(0)
  const [endSec, setEndSec] = useState(3)
  const [currentTime, setCurrentTime] = useState(0)
  const [width, setWidth] = useState(480)
  const [fps, setFps] = useState(12)
  const [maxColors, setMaxColors] = useState(128)
  const [loop, setLoop] = useState(true)

  const { video, handleFile, clear } = useLoadedVideo((loaded) => {
    job.clearResult()
    setStartSec(0)
    setEndSec(loaded.duration > 0 ? Math.min(loaded.duration, 10) : 5)
    setCurrentTime(0)
  })

  const estimatedFrames = Math.min(
    240,
    Math.max(2, Math.floor(Math.max(0.1, endSec - startSec) * fps)),
  )

  const handleGenerate = () => {
    if (!video) return
    void job.execute(({ engineMode, signal, onProgress }) =>
      createGifFromVideo(video, {
        startSec,
        endSec,
        fps,
        width,
        maxColors,
        loop,
        engineMode,
        signal,
        onProgress,
      }),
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
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <ToolPanel
              className="lg:col-span-5"
              eyebrow={copy.eyebrow}
              title={copy.title}
              actions={
                <ToolButton
                  variant="primary"
                  size="sm"
                  onClick={handleGenerate}
                  disabled={job.running}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{copy.generateBtn}</span>
                </ToolButton>
              }
            >
              <div className="space-y-4">
                <VideoEngineSelector
                  value={job.engineMode}
                  onChange={job.setEngineMode}
                  disabled={job.running}
                />

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <ToolField label={copy.widthLabel}>
                    <ToolSelect
                      value={String(width)}
                      onChange={(e) => setWidth(Number(e.target.value))}
                    >
                      <option value="320">320 px (Compact)</option>
                      <option value="480">480 px (Standard)</option>
                      <option value="640">640 px (Crisp)</option>
                      <option value="800">800 px (Large)</option>
                    </ToolSelect>
                  </ToolField>

                  <ToolField label={copy.colorsLabel}>
                    <ToolSelect
                      value={String(maxColors)}
                      onChange={(e) => setMaxColors(Number(e.target.value))}
                    >
                      <option value="32">32</option>
                      <option value="64">64</option>
                      <option value="128">128</option>
                      <option value="256">256</option>
                    </ToolSelect>
                  </ToolField>
                </div>

                <ToolField label={copy.fpsLabel(fps)}>
                  <input
                    type="range"
                    min={5}
                    max={24}
                    step={1}
                    value={fps}
                    onChange={(e) => setFps(Number(e.target.value))}
                    className="w-full accent-[var(--pt-accent)]"
                  />
                </ToolField>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="flex cursor-pointer items-center gap-2 pt-mono text-xs text-[var(--pt-ink)]">
                    <input
                      type="checkbox"
                      checked={loop}
                      onChange={(e) => setLoop(e.target.checked)}
                      className="h-4 w-4 accent-[var(--pt-accent)]"
                    />
                    <span>{copy.loopForever}</span>
                  </label>
                  <ToolBadge tone="neutral">
                    {copy.frameEstimate(estimatedFrames)}
                  </ToolBadge>
                </div>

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

                {video.duration > 0 && (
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
              mediaKind="image"
            />
          )}
        </>
      )}
    </div>
  )
}
