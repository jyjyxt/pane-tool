import { ArrowLeftRight, Play } from 'lucide-react'
import { useState } from 'react'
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
import {
  VIDEO_FORMAT_META,
  type VideoContainerFormat,
  type VideoQualityPreset,
} from '#/tools/video/types'
import { useLoadedVideo } from '#/tools/video/useLoadedVideo'
import { runVideoJob, useVideoJob } from '#/tools/video/videoPipeline'

interface ConverterCopy {
  eyebrow: string
  title: string
  convertBtn: string
  formatLabel: string
  qualityLabel: string
  fpsLabel: string
  fpsOriginal: string
  modeLabel: string
  modeSmart: string
  modeTranscode: string
  muteAudio: string
  qualityVeryHigh: string
  qualityHigh: string
  qualityMedium: string
  qualityLow: string
  qualityVeryLow: string
  previewEyebrow: string
  previewTitle: string
  nonPlayableHint: string
}

const CONVERTER_COPY: Record<LocaleId, ConverterCopy> = {
  en: {
    eyebrow: 'Transcoder',
    title: 'Video Format Conversion',
    convertBtn: 'Convert Video',
    formatLabel: 'Output Container',
    qualityLabel: 'Encoding Quality',
    fpsLabel: 'Frame Rate',
    fpsOriginal: 'Keep Original',
    modeLabel: 'Conversion Mode',
    modeSmart: 'Smart Remux (Fast copy when compatible)',
    modeTranscode: 'Always Re-encode (Maximum compatibility)',
    muteAudio: 'Remove audio track',
    qualityVeryHigh: 'Very High (Archival)',
    qualityHigh: 'High (Recommended)',
    qualityMedium: 'Medium (Balanced)',
    qualityLow: 'Low (Compact)',
    qualityVeryLow: 'Very Low (Smallest)',
    previewEyebrow: 'Source',
    previewTitle: 'Original Video Preview',
    nonPlayableHint:
      'Browser cannot preview this container natively — click Convert to transcode via FFmpeg.',
  },
  'zh-CN': {
    eyebrow: '格式转换',
    title: '视频格式转换',
    convertBtn: '开始转换',
    formatLabel: '目标封装格式',
    qualityLabel: '编码画质',
    fpsLabel: '帧率',
    fpsOriginal: '保持原始帧率',
    modeLabel: '转换策略',
    modeSmart: '智能转封装（兼容时直接拷贝流，极速）',
    modeTranscode: '强制重新编码（兼容性最佳）',
    muteAudio: '同时移除音轨',
    qualityVeryHigh: '极高画质',
    qualityHigh: '高画质（推荐）',
    qualityMedium: '均衡画质',
    qualityLow: '紧凑体积',
    qualityVeryLow: '极小体积',
    previewEyebrow: '源文件',
    previewTitle: '原视频预览',
    nonPlayableHint:
      '浏览器无法直接预览该封装格式，点击“开始转换”后将自动调用 FFmpeg 兼容引擎处理。',
  },
  ja: {
    eyebrow: '形式変換',
    title: '動画フォーマット変換',
    convertBtn: '変換を開始',
    formatLabel: '出力コンテナ形式',
    qualityLabel: 'エンコード品質',
    fpsLabel: 'フレームレート',
    fpsOriginal: '元のまま維持',
    modeLabel: '変換モード',
    modeSmart: 'スマート変換（互換時は高速リマックス）',
    modeTranscode: '常に再エンコード（最大互換性）',
    muteAudio: '音声トラックを削除',
    qualityVeryHigh: '最高画質',
    qualityHigh: '高画質（推奨）',
    qualityMedium: '標準（バランス）',
    qualityLow: '低画質（軽量）',
    qualityVeryLow: '最小サイズ',
    previewEyebrow: 'ソース',
    previewTitle: '元動画プレビュー',
    nonPlayableHint:
      'このコンテナはブラウザで直接再生できません。「変換を開始」で FFmpeg 互換エンジンにより変換できます。',
  },
}

export function VideoConverterTool() {
  const copy = useLocalizedCopy(CONVERTER_COPY)
  const job = useVideoJob()
  const { video, handleFile, clear } = useLoadedVideo(() => job.clearResult())

  const [format, setFormat] = useState<VideoContainerFormat>('mp4')
  const [quality, setQuality] = useState<VideoQualityPreset>('high')
  const [fps, setFps] = useState<number>(0)
  const [forceTranscode, setForceTranscode] = useState(false)
  const [mute, setMute] = useState(false)

  const handleConvert = () => {
    if (!video) return
    const needsTranscode = forceTranscode || fps > 0
    void job.execute(({ engineMode, signal, onProgress }) =>
      runVideoJob(
        video.file,
        {
          format,
          quality: needsTranscode ? quality : undefined,
          frameRate: fps > 0 ? fps : undefined,
          mute,
          fastCopy: !needsTranscode,
          forceTranscode,
          filenameSuffix: `-${format}`,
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
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <ToolPanel
              className="lg:col-span-5"
              eyebrow={copy.eyebrow}
              title={copy.title}
              actions={
                <ToolButton
                  variant="primary"
                  size="sm"
                  onClick={handleConvert}
                  disabled={job.running}
                >
                  <ArrowLeftRight className="h-3.5 w-3.5" />
                  <span>{copy.convertBtn}</span>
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
                    value={format}
                    onChange={(e) => setFormat(e.target.value as VideoContainerFormat)}
                  >
                    {(Object.keys(VIDEO_FORMAT_META) as VideoContainerFormat[]).map((key) => (
                      <option key={key} value={key}>
                        {VIDEO_FORMAT_META[key].label}
                      </option>
                    ))}
                  </ToolSelect>
                </ToolField>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <ToolField label={copy.qualityLabel}>
                    <ToolSelect
                      value={quality}
                      onChange={(e) => setQuality(e.target.value as VideoQualityPreset)}
                    >
                      <option value="very-high">{copy.qualityVeryHigh}</option>
                      <option value="high">{copy.qualityHigh}</option>
                      <option value="medium">{copy.qualityMedium}</option>
                      <option value="low">{copy.qualityLow}</option>
                      <option value="very-low">{copy.qualityVeryLow}</option>
                    </ToolSelect>
                  </ToolField>

                  <ToolField label={copy.fpsLabel}>
                    <ToolSelect
                      value={String(fps)}
                      onChange={(e) => setFps(Number(e.target.value))}
                    >
                      <option value="0">{copy.fpsOriginal}</option>
                      <option value="60">60 FPS</option>
                      <option value="30">30 FPS</option>
                      <option value="24">24 FPS</option>
                      <option value="15">15 FPS</option>
                    </ToolSelect>
                  </ToolField>
                </div>

                <ToolField label={copy.modeLabel}>
                  <ToolSelect
                    value={forceTranscode ? 'transcode' : 'smart'}
                    onChange={(e) => setForceTranscode(e.target.value === 'transcode')}
                  >
                    <option value="smart">{copy.modeSmart}</option>
                    <option value="transcode">{copy.modeTranscode}</option>
                  </ToolSelect>
                </ToolField>

                <label className="flex cursor-pointer items-center gap-2 pt-mono text-xs text-[var(--pt-ink)]">
                  <input
                    type="checkbox"
                    checked={mute}
                    onChange={(e) => setMute(e.target.checked)}
                    className="h-4 w-4 accent-[var(--pt-accent)]"
                  />
                  <span>{copy.muteAudio}</span>
                </label>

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
              {video.browserPlayable ? (
                <div
                  className="flex items-center justify-center overflow-hidden border border-[var(--pt-border)] bg-black/90 p-2"
                  style={{ borderRadius: 'var(--pt-radius-input)' }}
                >
                  <video
                    src={video.url}
                    controls
                    playsInline
                    className="max-h-[380px] w-full object-contain"
                  />
                </div>
              ) : (
                <div
                  className="flex min-h-[240px] flex-col items-center justify-center gap-2 border border-dashed border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] p-6 text-center"
                  style={{ borderRadius: 'var(--pt-radius-input)' }}
                >
                  <Play className="h-6 w-6 text-[var(--pt-ink-muted)]" />
                  <p className="max-w-md text-xs text-[var(--pt-ink-soft)]">
                    {copy.nonPlayableHint}
                  </p>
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
