import { Crop } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  ToolBadge,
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
import type { VideoContainerFormat, VideoCropRect } from '#/tools/video/types'
import { useLoadedVideo } from '#/tools/video/useLoadedVideo'
import { runVideoJob, useVideoJob } from '#/tools/video/videoPipeline'
import { ensureEven } from '#/tools/video/videoUtils'

type AspectPreset = 'original' | '16:9' | '9:16' | '1:1' | '4:3' | '4:5' | '21:9'
type ResolutionPreset = 'original' | '2160' | '1080' | '720' | '480' | 'custom'

const ASPECT_RATIOS: Record<Exclude<AspectPreset, 'original'>, number> = {
  '16:9': 16 / 9,
  '9:16': 9 / 16,
  '1:1': 1,
  '4:3': 4 / 3,
  '4:5': 4 / 5,
  '21:9': 21 / 9,
}

interface ResizeCropCopy {
  eyebrow: string
  title: string
  exportBtn: string
  aspectLabel: string
  aspectOriginal: string
  offsetX: string
  offsetY: string
  resolutionLabel: string
  resOriginal: string
  resCustom: string
  widthLabel: string
  heightLabel: string
  formatLabel: string
  previewEyebrow: string
  previewTitle: string
  cropSummary: (w: number, h: number) => string
}

const RESIZE_CROP_COPY: Record<LocaleId, ResizeCropCopy> = {
  en: {
    eyebrow: 'Geometry',
    title: 'Resize & Crop Frame',
    exportBtn: 'Apply & Export',
    aspectLabel: 'Aspect Ratio Crop',
    aspectOriginal: 'No Crop (Original)',
    offsetX: 'Horizontal Crop Position',
    offsetY: 'Vertical Crop Position',
    resolutionLabel: 'Output Resolution',
    resOriginal: 'Match Cropped Size',
    resCustom: 'Custom Dimensions',
    widthLabel: 'Width (px)',
    heightLabel: 'Height (px)',
    formatLabel: 'Output Format',
    previewEyebrow: 'Crop Frame Preview',
    previewTitle: 'Highlighted Export Area',
    cropSummary: (w, h) => `Crop: ${w} × ${h} px`,
  },
  'zh-CN': {
    eyebrow: '画面裁切与缩放',
    title: '视频分辨率与画面裁剪',
    exportBtn: '应用并导出',
    aspectLabel: '画面比例裁剪',
    aspectOriginal: '不裁剪（保持原画面）',
    offsetX: '水平裁剪位置',
    offsetY: '垂直裁剪位置',
    resolutionLabel: '输出分辨率',
    resOriginal: '跟随裁剪后尺寸',
    resCustom: '自定义宽高',
    widthLabel: '宽度 (px)',
    heightLabel: '高度 (px)',
    formatLabel: '输出格式',
    previewEyebrow: '裁切预览',
    previewTitle: '高亮区域为最终导出画面',
    cropSummary: (w, h) => `裁剪区域：${w} × ${h} px`,
  },
  ja: {
    eyebrow: 'リサイズ・切り抜き',
    title: '解像度変更と画面クロップ',
    exportBtn: '適用して書き出し',
    aspectLabel: 'アスペクト比クロップ',
    aspectOriginal: 'クロップなし（元サイズ）',
    offsetX: '水平クロップ位置',
    offsetY: '垂直クロップ位置',
    resolutionLabel: '出力解像度',
    resOriginal: 'クロップ後のサイズ',
    resCustom: 'カスタムサイズ',
    widthLabel: '幅 (px)',
    heightLabel: '高さ (px)',
    formatLabel: '出力形式',
    previewEyebrow: 'クロッププレビュー',
    previewTitle: '枠内が書き出し範囲です',
    cropSummary: (w, h) => `クロップ: ${w} × ${h} px`,
  },
}

export function VideoResizeCropTool() {
  const copy = useLocalizedCopy(RESIZE_CROP_COPY)
  const job = useVideoJob()

  const [aspect, setAspect] = useState<AspectPreset>('original')
  const [posX, setPosX] = useState(50)
  const [posY, setPosY] = useState(50)
  const [resPreset, setResPreset] = useState<ResolutionPreset>('original')
  const [customWidth, setCustomWidth] = useState(1280)
  const [customHeight, setCustomHeight] = useState(720)
  const [format, setFormat] = useState<VideoContainerFormat>('mp4')

  const { video, handleFile, clear } = useLoadedVideo((loaded) => {
    job.clearResult()
    setAspect('original')
    setPosX(50)
    setPosY(50)
    if (loaded.width > 0 && loaded.height > 0) {
      setCustomWidth(loaded.width)
      setCustomHeight(loaded.height)
    }
  })

  const cropRect = useMemo<VideoCropRect | null>(() => {
    if (!video || video.width <= 0 || video.height <= 0 || aspect === 'original') {
      return null
    }
    const targetRatio = ASPECT_RATIOS[aspect]
    const srcRatio = video.width / video.height

    let cw: number
    let ch: number
    if (srcRatio > targetRatio) {
      ch = video.height
      cw = ensureEven(Math.min(video.width, ch * targetRatio))
    } else {
      cw = video.width
      ch = ensureEven(Math.min(video.height, cw / targetRatio))
    }

    const maxLeft = Math.max(0, video.width - cw)
    const maxTop = Math.max(0, video.height - ch)
    return {
      left: Math.round((maxLeft * posX) / 100),
      top: Math.round((maxTop * posY) / 100),
      width: cw,
      height: ch,
    }
  }, [video, aspect, posX, posY])

  const handleExport = () => {
    if (!video) return
    let outWidth: number | undefined
    let outHeight: number | undefined

    if (resPreset === 'custom') {
      outWidth = ensureEven(customWidth)
      outHeight = ensureEven(customHeight)
    } else if (resPreset !== 'original') {
      const targetH = Number(resPreset)
      const baseW = cropRect?.width ?? (video.width || 1280)
      const baseH = cropRect?.height ?? (video.height || 720)
      const ratio = baseW / Math.max(1, baseH)
      outHeight = ensureEven(targetH)
      outWidth = ensureEven(targetH * ratio)
    }

    void job.execute(({ engineMode, signal, onProgress }) =>
      runVideoJob(
        video.file,
        {
          format,
          crop: cropRect ?? undefined,
          width: outWidth,
          height: outHeight,
          fit: resPreset === 'custom' ? 'fill' : 'contain',
          quality: 'high',
          forceTranscode: true,
          filenameSuffix: cropRect ? '-cropped' : '-resized',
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
                  onClick={handleExport}
                  disabled={job.running}
                >
                  <Crop className="h-3.5 w-3.5" />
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

                <ToolField label={copy.aspectLabel}>
                  <ToolSelect
                    value={aspect}
                    onChange={(e) => setAspect(e.target.value as AspectPreset)}
                  >
                    <option value="original">{copy.aspectOriginal}</option>
                    <option value="16:9">16:9 (Widescreen / YouTube)</option>
                    <option value="9:16">9:16 (Vertical / Reels / Shorts)</option>
                    <option value="1:1">1:1 (Square)</option>
                    <option value="4:3">4:3 (Classic)</option>
                    <option value="4:5">4:5 (Social Portrait)</option>
                    <option value="21:9">21:9 (Cinematic)</option>
                  </ToolSelect>
                </ToolField>

                {cropRect && (
                  <div className="grid grid-cols-2 gap-3">
                    <ToolField label={`${copy.offsetX}: ${posX}%`}>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={posX}
                        onChange={(e) => setPosX(Number(e.target.value))}
                        className="w-full accent-[var(--pt-accent)]"
                      />
                    </ToolField>

                    <ToolField label={`${copy.offsetY}: ${posY}%`}>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={posY}
                        onChange={(e) => setPosY(Number(e.target.value))}
                        className="w-full accent-[var(--pt-accent)]"
                      />
                    </ToolField>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <ToolField label={copy.resolutionLabel}>
                    <ToolSelect
                      value={resPreset}
                      onChange={(e) => setResPreset(e.target.value as ResolutionPreset)}
                    >
                      <option value="original">{copy.resOriginal}</option>
                      <option value="2160">2160p (4K)</option>
                      <option value="1080">1080p (Full HD)</option>
                      <option value="720">720p (HD)</option>
                      <option value="480">480p (SD)</option>
                      <option value="custom">{copy.resCustom}</option>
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
                    </ToolSelect>
                  </ToolField>
                </div>

                {resPreset === 'custom' && (
                  <div className="grid grid-cols-2 gap-3">
                    <ToolField label={copy.widthLabel}>
                      <ToolInput
                        type="number"
                        min="64"
                        max="3840"
                        step="2"
                        value={customWidth}
                        onChange={(e) => setCustomWidth(Number(e.target.value) || 640)}
                      />
                    </ToolField>
                    <ToolField label={copy.heightLabel}>
                      <ToolInput
                        type="number"
                        min="64"
                        max="2160"
                        step="2"
                        value={customHeight}
                        onChange={(e) => setCustomHeight(Number(e.target.value) || 360)}
                      />
                    </ToolField>
                  </div>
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
                cropRect && (
                  <ToolBadge tone="accent">
                    {copy.cropSummary(cropRect.width, cropRect.height)}
                  </ToolBadge>
                )
              }
            >
              {video.browserPlayable && (
                <div
                  className="flex items-center justify-center overflow-hidden border border-[var(--pt-border)] bg-black/90 p-3"
                  style={{ borderRadius: 'var(--pt-radius-input)' }}
                >
                  <div className="relative inline-block max-h-[360px] max-w-full">
                    <video
                      src={video.url}
                      controls
                      playsInline
                      className="block max-h-[360px] max-w-full"
                    />
                    {cropRect && video.width > 0 && video.height > 0 && (
                      <div
                        className="pointer-events-none absolute border-2 border-[var(--pt-accent)] shadow-[0_0_0_9999px_rgba(0,0,0,0.52)]"
                        style={{
                          left: `${(cropRect.left / video.width) * 100}%`,
                          top: `${(cropRect.top / video.height) * 100}%`,
                          width: `${(cropRect.width / video.width) * 100}%`,
                          height: `${(cropRect.height / video.height) * 100}%`,
                        }}
                      />
                    )}
                  </div>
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
