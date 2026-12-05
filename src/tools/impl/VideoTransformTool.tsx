import { FlipHorizontal, FlipVertical, RotateCcw, RotateCw } from 'lucide-react'
import { useState } from 'react'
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
import type { VideoContainerFormat, VideoRotation } from '#/tools/video/types'
import { useLoadedVideo } from '#/tools/video/useLoadedVideo'
import { runVideoJob, useVideoJob } from '#/tools/video/videoPipeline'

interface TransformCopy {
  eyebrow: string
  title: string
  exportBtn: string
  rotateLabel: string
  rotateLeft: string
  rotateRight: string
  flipLabel: string
  flipH: string
  flipV: string
  reset: string
  formatLabel: string
  previewEyebrow: string
  previewTitle: string
  noTransformHint: string
  statusBadge: (rot: number, fh: boolean, fv: boolean) => string
}

const TRANSFORM_COPY: Record<LocaleId, TransformCopy> = {
  en: {
    eyebrow: 'Orientation',
    title: 'Rotate & Mirror Video',
    exportBtn: 'Export Transformed',
    rotateLabel: 'Clockwise Rotation',
    rotateLeft: 'Rotate -90°',
    rotateRight: 'Rotate +90°',
    flipLabel: 'Mirror Flip',
    flipH: 'Flip Horizontal',
    flipV: 'Flip Vertical',
    reset: 'Reset',
    formatLabel: 'Output Format',
    previewEyebrow: 'Live Orientation Preview',
    previewTitle: 'Transformed Frame',
    noTransformHint: 'Choose a rotation angle or mirror flip to transform the video.',
    statusBadge: (rot, fh, fv) =>
      `${rot}°${fh ? ' · Flip H' : ''}${fv ? ' · Flip V' : ''}`,
  },
  'zh-CN': {
    eyebrow: '旋转与镜像',
    title: '视频旋转与翻转',
    exportBtn: '应用并导出',
    rotateLabel: '顺时针旋转角度',
    rotateLeft: '左转 90°',
    rotateRight: '右转 90°',
    flipLabel: '镜像翻转',
    flipH: '水平镜像',
    flipV: '垂直翻转',
    reset: '重置',
    formatLabel: '输出格式',
    previewEyebrow: '实时方向预览',
    previewTitle: '变换后效果预览',
    noTransformHint: '请选择旋转角度或开启镜像翻转后再导出。',
    statusBadge: (rot, fh, fv) =>
      `${rot}°${fh ? ' · 水平镜像' : ''}${fv ? ' · 垂直翻转' : ''}`,
  },
  ja: {
    eyebrow: '回転・反転',
    title: '動画の回転とミラー反転',
    exportBtn: '変換して書き出し',
    rotateLabel: '時計回りの回転角度',
    rotateLeft: '左へ 90°',
    rotateRight: '右へ 90°',
    flipLabel: 'ミラー反転',
    flipH: '左右反転',
    flipV: '上下反転',
    reset: 'リセット',
    formatLabel: '出力形式',
    previewEyebrow: 'リアルタイムプレビュー',
    previewTitle: '変換後の向き',
    noTransformHint: '回転角度または反転オプションを選択してください。',
    statusBadge: (rot, fh, fv) =>
      `${rot}°${fh ? ' · 左右反転' : ''}${fv ? ' · 上下反転' : ''}`,
  },
}

export function VideoTransformTool() {
  const copy = useLocalizedCopy(TRANSFORM_COPY)
  const job = useVideoJob()

  const [rotate, setRotate] = useState<VideoRotation>(0)
  const [flipH, setFlipH] = useState(false)
  const [flipV, setFlipV] = useState(false)
  const [format, setFormat] = useState<VideoContainerFormat>('mp4')

  const { video, handleFile, clear } = useLoadedVideo(() => {
    job.clearResult()
    setRotate(0)
    setFlipH(false)
    setFlipV(false)
  })

  const hasChanges = rotate !== 0 || flipH || flipV

  const rotateBy = (delta: number) => {
    setRotate((((rotate + delta) % 360) + 360) % 360 as VideoRotation)
  }

  const handleExport = () => {
    if (!video) return
    void job.execute(({ engineMode, signal, onProgress }) =>
      runVideoJob(
        video.file,
        {
          format,
          rotate,
          flipH,
          flipV,
          quality: 'high',
          forceTranscode: true,
          filenameSuffix: '-transformed',
        },
        { engineMode, signal, onProgress },
      ),
    )
  }

  const cssTransform = `scaleX(${flipH ? -1 : 1}) scaleY(${flipV ? -1 : 1}) rotate(${rotate}deg)`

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
                  onClick={handleExport}
                  disabled={job.running || !hasChanges}
                >
                  <RotateCw className="h-3.5 w-3.5" />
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

                <ToolField label={copy.rotateLabel}>
                  <div className="flex flex-wrap gap-2">
                    <ToolButton
                      variant="secondary"
                      size="sm"
                      onClick={() => rotateBy(-90)}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>{copy.rotateLeft}</span>
                    </ToolButton>
                    <ToolButton
                      variant="secondary"
                      size="sm"
                      onClick={() => rotateBy(90)}
                    >
                      <RotateCw className="h-3.5 w-3.5" />
                      <span>{copy.rotateRight}</span>
                    </ToolButton>
                    {([0, 90, 180, 270] as VideoRotation[]).map((deg) => (
                      <ToolButton
                        key={deg}
                        variant={rotate === deg ? 'primary' : 'ghost'}
                        size="sm"
                        onClick={() => setRotate(deg)}
                      >
                        {deg}°
                      </ToolButton>
                    ))}
                  </div>
                </ToolField>

                <ToolField label={copy.flipLabel}>
                  <div className="flex flex-wrap gap-2">
                    <ToolButton
                      variant={flipH ? 'primary' : 'secondary'}
                      size="sm"
                      onClick={() => setFlipH((v) => !v)}
                    >
                      <FlipHorizontal className="h-3.5 w-3.5" />
                      <span>{copy.flipH}</span>
                    </ToolButton>
                    <ToolButton
                      variant={flipV ? 'primary' : 'secondary'}
                      size="sm"
                      onClick={() => setFlipV((v) => !v)}
                    >
                      <FlipVertical className="h-3.5 w-3.5" />
                      <span>{copy.flipV}</span>
                    </ToolButton>
                    <ToolButton
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setRotate(0)
                        setFlipH(false)
                        setFlipV(false)
                      }}
                    >
                      {copy.reset}
                    </ToolButton>
                  </div>
                </ToolField>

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

                {!hasChanges && (
                  <p className="pt-mono text-[11px] text-[var(--pt-ink-muted)]">
                    {copy.noTransformHint}
                  </p>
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
              eyebrow={copy.previewEyebrow}
              title={copy.previewTitle}
              actions={
                <ToolBadge tone={hasChanges ? 'accent' : 'neutral'}>
                  {copy.statusBadge(rotate, flipH, flipV)}
                </ToolBadge>
              }
            >
              {video.browserPlayable && (
                <div
                  className="flex min-h-[300px] items-center justify-center overflow-hidden border border-[var(--pt-border)] bg-black/90 p-6"
                  style={{ borderRadius: 'var(--pt-radius-input)' }}
                >
                  <video
                    src={video.url}
                    controls
                    playsInline
                    className="max-h-[300px] max-w-full transition-transform duration-200"
                    style={{ transform: cssTransform }}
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
