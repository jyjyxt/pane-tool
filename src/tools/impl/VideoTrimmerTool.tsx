import { Play, Scissors } from 'lucide-react'
import { useRef, useState } from 'react'
import {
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
  VideoEngineSelector,
  VideoProgressPanel,
} from '#/tools/video/VideoEngineBar'
import { VideoOutputCard } from '#/tools/video/VideoOutputCard'
import { VideoTimelineRange } from '#/tools/video/VideoTimelineRange'
import type { VideoContainerFormat } from '#/tools/video/types'
import { useLoadedVideo } from '#/tools/video/useLoadedVideo'
import { runVideoJob, useVideoJob } from '#/tools/video/videoPipeline'
import { formatTimestamp, parseTimeInput } from '#/tools/video/videoUtils'

interface TrimmerCopy {
  eyebrow: string
  title: string
  exportBtn: string
  previewClipBtn: string
  startInput: string
  endInput: string
  cutModeLabel: string
  cutModeFast: string
  cutModeExact: string
  formatLabel: string
  timelineEyebrow: string
  timelineTitle: string
}

const TRIMMER_COPY: Record<LocaleId, TrimmerCopy> = {
  en: {
    eyebrow: 'Clip Cutter',
    title: 'Trim Settings',
    exportBtn: 'Export Clip',
    previewClipBtn: 'Preview Selection',
    startInput: 'Start (mm:ss.ss)',
    endInput: 'End (mm:ss.ss)',
    cutModeLabel: 'Cutting Accuracy',
    cutModeFast: 'Fast Lossless Copy (Near keyframe)',
    cutModeExact: 'Frame-Accurate Re-encode',
    formatLabel: 'Output Format',
    timelineEyebrow: 'Timeline',
    timelineTitle: 'Select In & Out Points',
  },
  'zh-CN': {
    eyebrow: '片段裁剪',
    title: '剪辑参数',
    exportBtn: '导出片段',
    previewClipBtn: '试播选中片段',
    startInput: '起点 (mm:ss.ss)',
    endInput: '终点 (mm:ss.ss)',
    cutModeLabel: '剪辑精度',
    cutModeFast: '极速无损直切（按关键帧）',
    cutModeExact: '逐帧精准重编码',
    formatLabel: '导出格式',
    timelineEyebrow: '时间轴',
    timelineTitle: '拖动选择起止时间',
  },
  ja: {
    eyebrow: 'トリミング',
    title: 'カット設定',
    exportBtn: 'クリップ書き出し',
    previewClipBtn: '選択範囲を再生',
    startInput: '開始 (mm:ss.ss)',
    endInput: '終了 (mm:ss.ss)',
    cutModeLabel: 'カット精度',
    cutModeFast: '高速無劣化コピー（キーフレーム基準）',
    cutModeExact: 'フレーム単位で再エンコード',
    formatLabel: '出力形式',
    timelineEyebrow: 'タイムライン',
    timelineTitle: '開始・終了位置を選択',
  },
}

export function VideoTrimmerTool() {
  const copy = useLocalizedCopy(TRIMMER_COPY)
  const job = useVideoJob()
  const videoRef = useRef<HTMLVideoElement>(null)
  const previewingSelectionRef = useRef(false)

  const [startSec, setStartSec] = useState(0)
  const [endSec, setEndSec] = useState(3)
  const [startText, setStartText] = useState('00:00.00')
  const [endText, setEndText] = useState('00:03.00')
  const [currentTime, setCurrentTime] = useState(0)
  const [exactCut, setExactCut] = useState(false)
  const [format, setFormat] = useState<VideoContainerFormat>('mp4')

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
    <div className="space-y-5">
      <VideoDropzone
        onFile={handleFile}
        compact={Boolean(video)}
        currentVideo={video}
        onClear={() => {
          previewingSelectionRef.current = false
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
                    value={exactCut ? 'exact' : 'fast'}
                    onChange={(e) => setExactCut(e.target.value === 'exact')}
                  >
                    <option value="fast">{copy.cutModeFast}</option>
                    <option value="exact">{copy.cutModeExact}</option>
                  </ToolSelect>
                </ToolField>

                <ToolField label={copy.formatLabel}>
                  <ToolSelect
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
