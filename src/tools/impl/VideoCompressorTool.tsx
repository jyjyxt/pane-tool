import { SlidersHorizontal } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  StatTile,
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
import type {
  VideoContainerFormat,
  VideoQualityPreset,
} from '#/tools/video/types'
import { useLoadedVideo } from '#/tools/video/useLoadedVideo'
import { runVideoJob, useVideoJob } from '#/tools/video/videoPipeline'
import { formatBitrate, formatBytes } from '#/tools/video/videoUtils'

interface CompressorCopy {
  eyebrow: string
  title: string
  compressBtn: string
  formatLabel: string
  presetLabel: string
  targetMbLabel: string
  targetMbHint: string
  targetMbPlaceholder: string
  clear: string
  maxHeightLabel: string
  keepOriginal: string
  fpsLabel: string
  muteAudio: string
  sourceSize: string
  sourceBitrate: string
  targetBitrate: string
  presetBalanced: string
  presetCompact: string
  presetTiny: string
  presetHigh: string
  autoPreset: string
}

const COMPRESSOR_COPY: Record<LocaleId, CompressorCopy> = {
  en: {
    eyebrow: 'Compression',
    title: 'Video Size & Bitrate Compressor',
    compressBtn: 'Compress Video',
    formatLabel: 'Output Format',
    presetLabel: 'Compression Level',
    targetMbLabel: 'Target File Size (MB, optional)',
    targetMbHint: 'Auto-calculates bitrate',
    targetMbPlaceholder: 'e.g. 10',
    clear: 'Clear',
    maxHeightLabel: 'Max Resolution Cap',
    keepOriginal: 'Keep Original',
    fpsLabel: 'Max Frame Rate',
    muteAudio: 'Strip audio to save extra space',
    sourceSize: 'Original Size',
    sourceBitrate: 'Estimated Source Bitrate',
    targetBitrate: 'Target Video Bitrate',
    presetHigh: 'Light (High Quality)',
    presetBalanced: 'Balanced (Recommended)',
    presetCompact: 'Strong (Compact)',
    presetTiny: 'Maximum (Smallest)',
    autoPreset: 'Guided by preset',
  },
  'zh-CN': {
    eyebrow: '体积压缩',
    title: '视频压缩与码率控制',
    compressBtn: '开始压缩',
    formatLabel: '输出格式',
    presetLabel: '压缩档位',
    targetMbLabel: '目标文件大小（MB，可选）',
    targetMbHint: '按时长自动反算码率',
    targetMbPlaceholder: '例如 10',
    clear: '清空',
    maxHeightLabel: '最大分辨率上限',
    keepOriginal: '保持原始分辨率',
    fpsLabel: '帧率上限',
    muteAudio: '去除音轨以进一步减小体积',
    sourceSize: '原始体积',
    sourceBitrate: '估算原始码率',
    targetBitrate: '目标视频码率',
    presetHigh: '轻度压缩（高画质）',
    presetBalanced: '均衡压缩（推荐）',
    presetCompact: '强力压缩（小体积）',
    presetTiny: '极限压缩（最小）',
    autoPreset: '由档位自动控制',
  },
  ja: {
    eyebrow: '動画圧縮',
    title: '動画サイズ・ビットレート圧縮',
    compressBtn: '圧縮を開始',
    formatLabel: '出力形式',
    presetLabel: '圧縮レベル',
    targetMbLabel: '目標ファイルサイズ（MB・任意）',
    targetMbHint: '再生時間から自動計算',
    targetMbPlaceholder: '例: 10',
    clear: 'クリア',
    maxHeightLabel: '最大解像度の上限',
    keepOriginal: '元の解像度を維持',
    fpsLabel: '最大フレームレート',
    muteAudio: '音声を削除してさらに軽量化',
    sourceSize: '元サイズ',
    sourceBitrate: '推定元ビットレート',
    targetBitrate: '目標動画ビットレート',
    presetHigh: '軽度（高画質）',
    presetBalanced: 'バランス（推奨）',
    presetCompact: '強圧縮（軽量）',
    presetTiny: '最大圧縮（最小）',
    autoPreset: 'プリセット自動制御',
  },
}

export function VideoCompressorTool() {
  const copy = useLocalizedCopy(COMPRESSOR_COPY)
  const job = useVideoJob()
  const { video, handleFile, clear } = useLoadedVideo(() => job.clearResult())

  const [format, setFormat] = useState<VideoContainerFormat>('mp4')
  const [preset, setPreset] = useState<VideoQualityPreset>('low')
  const [targetMb, setTargetMb] = useState('')
  const [maxHeight, setMaxHeight] = useState(0)
  const [fps, setFps] = useState(0)
  const [mute, setMute] = useState(false)

  const sourceBitrate = useMemo(() => {
    if (!video || video.duration <= 0) return null
    return Math.round((video.size * 8) / video.duration)
  }, [video])

  const computedVideoBitrate = useMemo(() => {
    const mb = Number(targetMb)
    if (!video || !Number.isFinite(mb) || mb <= 0 || video.duration <= 0) {
      return undefined
    }
    const totalBps = (mb * 1024 * 1024 * 8) / video.duration
    const audioReserve = mute ? 0 : 96_000
    return Math.max(180_000, Math.round(totalBps * 0.92 - audioReserve))
  }, [targetMb, video, mute])

  const handleCompress = () => {
    if (!video) return
    const shouldScale = maxHeight > 0 && (video.height === 0 || video.height > maxHeight)
    void job.execute(({ engineMode, signal, onProgress }) =>
      runVideoJob(
        video.file,
        {
          format,
          quality: preset,
          videoBitrate: computedVideoBitrate,
          audioBitrate: mute ? undefined : 96_000,
          height: shouldScale ? maxHeight : undefined,
          frameRate: fps > 0 ? fps : undefined,
          mute,
          forceTranscode: true,
          filenameSuffix: '-compressed',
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
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <StatTile label={copy.sourceSize} value={formatBytes(video.size)} />
            <StatTile
              label={copy.sourceBitrate}
              value={formatBitrate(sourceBitrate)}
            />
            <StatTile
              label={copy.targetBitrate}
              value={
                computedVideoBitrate
                  ? formatBitrate(computedVideoBitrate)
                  : copy.autoPreset
              }
            />
          </div>

          <ToolPanel
            eyebrow={copy.eyebrow}
            title={copy.title}
            actions={
              <ToolButton
                variant="primary"
                size="sm"
                onClick={handleCompress}
                disabled={job.running}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>{copy.compressBtn}</span>
              </ToolButton>
            }
          >
            <div className="space-y-4">
              <VideoEngineSelector
                value={job.engineMode}
                onChange={job.setEngineMode}
                disabled={job.running}
              />

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <ToolField label={copy.formatLabel}>
                  <ToolSelect
                    value={format}
                    onChange={(e) => setFormat(e.target.value as VideoContainerFormat)}
                  >
                    <option value="mp4">MP4 (H.264 — Universal)</option>
                    <option value="webm">WebM (VP9 — Compact Web)</option>
                  </ToolSelect>
                </ToolField>

                <ToolField label={copy.presetLabel}>
                  <ToolSelect
                    value={preset}
                    onChange={(e) => setPreset(e.target.value as VideoQualityPreset)}
                    disabled={Boolean(computedVideoBitrate)}
                  >
                    <option value="high">{copy.presetHigh}</option>
                    <option value="medium">{copy.presetBalanced}</option>
                    <option value="low">{copy.presetCompact}</option>
                    <option value="very-low">{copy.presetTiny}</option>
                  </ToolSelect>
                </ToolField>

                <ToolField label={copy.targetMbLabel} hint={copy.targetMbHint}>
                  <div className="flex gap-2">
                    <ToolInput
                      type="number"
                      min="0.5"
                      step="0.5"
                      placeholder={copy.targetMbPlaceholder}
                      value={targetMb}
                      onChange={(e) => setTargetMb(e.target.value)}
                    />
                    {targetMb && (
                      <ToolButton
                        variant="ghost"
                        size="sm"
                        onClick={() => setTargetMb('')}
                      >
                        {copy.clear}
                      </ToolButton>
                    )}
                  </div>
                </ToolField>

                <ToolField label={copy.maxHeightLabel}>
                  <ToolSelect
                    value={String(maxHeight)}
                    onChange={(e) => setMaxHeight(Number(e.target.value))}
                  >
                    <option value="0">{copy.keepOriginal}</option>
                    <option value="1080">1080p (Full HD)</option>
                    <option value="720">720p (HD)</option>
                    <option value="480">480p (SD)</option>
                    <option value="360">360p (Compact)</option>
                  </ToolSelect>
                </ToolField>

                <ToolField label={copy.fpsLabel}>
                  <ToolSelect
                    value={String(fps)}
                    onChange={(e) => setFps(Number(e.target.value))}
                  >
                    <option value="0">{copy.keepOriginal}</option>
                    <option value="30">30 FPS</option>
                    <option value="24">24 FPS</option>
                    <option value="15">15 FPS</option>
                  </ToolSelect>
                </ToolField>

                <div className="flex items-end pb-2">
                  <label className="flex cursor-pointer items-center gap-2 pt-mono text-xs text-[var(--pt-ink)]">
                    <input
                      type="checkbox"
                      checked={mute}
                      onChange={(e) => setMute(e.target.checked)}
                      className="h-4 w-4 accent-[var(--pt-accent)]"
                    />
                    <span>{copy.muteAudio}</span>
                  </label>
                </div>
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

          {job.result && (
            <VideoOutputCard result={job.result} originalSize={video.size} />
          )}
        </>
      )}
    </div>
  )
}
