import { FlipHorizontal, FlipVertical, RotateCcw, RotateCw, Sparkles, Upload } from 'lucide-react'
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
import { useVideoStageInput } from '#/tools/video/useVideoStageInput'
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

  const stage = useVideoStageInput({
    onFile: handleFile,
    hasVideo: Boolean(video),
  })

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
            <RotateCw className="h-8 w-8" />
          </div>
          <div className="text-lg font-extrabold tracking-tight text-[var(--pt-ink)]">
            {stage.stageCopy.dropOverlay}
          </div>
        </div>
      )}

      {/* STATE 1: EMPTY — Rotate & Mirror Deck */}
      {!video && (
        <div className="flex flex-col items-center gap-4 px-2 py-2 lg:my-auto">
          <div className="hidden w-full max-w-[1200px] grid-cols-[minmax(0,1.15fr)_auto_minmax(0,1fr)] items-center gap-4 lg:grid">
            {/* LEFT CARD — Live Orientation Preview Monitor */}
            <button
              type="button"
              onClick={stage.openFilePicker}
              className="group relative flex cursor-pointer flex-col overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 text-left shadow-[var(--pt-shadow-card)] transition-all hover:border-[var(--pt-accent)] hover:shadow-md"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  <RotateCw className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  {copy.previewEyebrow}
                </span>
                <ToolBadge tone={hasChanges ? 'accent' : 'neutral'}>
                  {copy.statusBadge(rotate, flipH, flipV)}
                </ToolBadge>
              </div>

              <div
                className="flex aspect-[16/10] w-full items-center justify-center overflow-hidden border border-white/10 bg-[#12151e] p-6"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <div
                  className="flex h-24 w-36 flex-col items-center justify-center rounded border-2 border-[var(--pt-accent)] bg-gradient-to-br from-sky-500/30 to-indigo-600/30 transition-transform duration-200"
                  style={{ transform: cssTransform }}
                >
                  <span className="pt-mono text-2xl font-black text-white">F</span>
                  <span className="pt-mono text-[0.75rem] text-white/70">TOP ↑</span>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between pt-mono text-xs text-[var(--pt-ink-muted)]">
                <span className="truncate">{stage.stageCopy.dropHint}</span>
                <span className="shrink-0 font-semibold text-[var(--pt-accent)]">
                  {stage.stageCopy.uploadVideo} →
                </span>
              </div>
            </button>

            {/* CENTER BUS */}
            <div className="flex flex-col items-center gap-2 px-1">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-accent)] shadow-sm">
                <RotateCw className="h-4 w-4" />
              </div>
              <span className="rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5 pt-mono text-[0.75rem] font-bold tracking-wider text-[var(--pt-ink-soft)] uppercase">
                {rotate}° → {format.toUpperCase()}
              </span>
            </div>

            {/* RIGHT CARD — Orientation Cartridge */}
            <div
              className="flex flex-col justify-between gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 shadow-[var(--pt-shadow-card)]"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <ToolField label={copy.rotateLabel}>
                <div className="grid grid-cols-4 gap-1.5">
                  {([0, 90, 180, 270] as VideoRotation[]).map((deg) => (
                    <ToolButton
                      key={deg}
                      size="sm"
                      variant={rotate === deg ? 'primary' : 'secondary'}
                      onClick={() => setRotate(deg)}
                    >
                      {deg}°
                    </ToolButton>
                  ))}
                </div>
              </ToolField>

              <ToolField label={copy.flipLabel}>
                <div className="grid grid-cols-2 gap-1.5">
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
                </div>
              </ToolField>

              <ToolField label={copy.formatLabel}>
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
              </ToolField>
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
              <RotateCw className="h-7 w-7 text-[var(--pt-accent)]" />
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

      {/* STATE 2: ACTIVE — Video Loaded Transform */}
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
                    size="sm"
                    value={format}
                    onChange={(e) => setFormat(e.target.value as VideoContainerFormat)}
                  >
                    <option value="mp4">MP4</option>
                    <option value="webm">WebM</option>
                    <option value="mov">MOV</option>
                  </ToolSelect>
                </ToolField>

                {!hasChanges && (
                  <p className="pt-mono text-xs text-[var(--pt-ink-muted)]">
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
                    className="max-h-[42svh] max-w-full transition-transform duration-200"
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
