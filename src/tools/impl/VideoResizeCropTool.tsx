import { Crop } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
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
import { probeVideoFile, runVideoJob, useVideoJob } from '#/tools/video/videoPipeline'
import { ensureEven } from '#/tools/video/videoUtils'

type AspectPreset = 'original' | '16:9' | '9:16' | '1:1' | '4:3' | '4:5' | '21:9'
type ResolutionPreset = 'original' | '2160' | '1080' | '720' | '480' | 'custom'

const MIN_CUSTOM_DIM = 64
const MAX_CUSTOM_WIDTH = 3840
const MAX_CUSTOM_HEIGHT = 2160
const DEFAULT_CUSTOM_WIDTH = 1280
const DEFAULT_CUSTOM_HEIGHT = 720

function floorEven(value: number): number {
  return Math.max(2, Math.floor(value / 2) * 2)
}

function clampCustomDim(
  raw: string,
  min: number,
  max: number,
  fallback: number,
): number {
  const safeFallback = Math.min(max, Math.max(min, Math.round(fallback / 2) * 2))
  const trimmed = raw.trim()
  if (!trimmed) return safeFallback
  const parsed = Number(trimmed)
  if (!Number.isFinite(parsed)) return safeFallback
  const clamped = Math.min(max, Math.max(min, parsed))
  const even = Math.round(clamped / 2) * 2
  return Math.min(max, Math.max(min, even))
}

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
  cropUnavailableHint: string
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
    cropUnavailableHint:
      'Aspect crop requires readable video dimensions (unavailable for this container).',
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
    cropUnavailableHint:
      '画面比例裁剪需要读取视频分辨率（当前封装格式暂无法读取）。',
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
    cropUnavailableHint:
      'アスペクト比クロップには動画解像度の読み取りが必要です（この形式では利用できません）。',
  },
}

export function VideoResizeCropTool() {
  const copy = useLocalizedCopy(RESIZE_CROP_COPY)
  const job = useVideoJob()

  const [aspect, setAspect] = useState<AspectPreset>('original')
  const [posX, setPosX] = useState(50)
  const [posY, setPosY] = useState(50)
  const [resPreset, setResPreset] = useState<ResolutionPreset>('original')
  const [customWidthText, setCustomWidthText] = useState(String(DEFAULT_CUSTOM_WIDTH))
  const [customHeightText, setCustomHeightText] = useState(String(DEFAULT_CUSTOM_HEIGHT))
  const [format, setFormat] = useState<VideoContainerFormat>('mp4')
  const [probedDims, setProbedDims] = useState<{ width: number; height: number } | null>(
    null,
  )

  const { video, handleFile, clear } = useLoadedVideo((loaded) => {
    job.clearResult()
    setProbedDims(null)
    setAspect('original')
    setPosX(50)
    setPosY(50)
    if (loaded.width > 0 && loaded.height > 0) {
      setCustomWidthText(
        String(
          clampCustomDim(
            String(loaded.width),
            MIN_CUSTOM_DIM,
            MAX_CUSTOM_WIDTH,
            DEFAULT_CUSTOM_WIDTH,
          ),
        ),
      )
      setCustomHeightText(
        String(
          clampCustomDim(
            String(loaded.height),
            MIN_CUSTOM_DIM,
            MAX_CUSTOM_HEIGHT,
            DEFAULT_CUSTOM_HEIGHT,
          ),
        ),
      )
    }
  })

  useEffect(() => {
    if (!video || (video.width > 0 && video.height > 0)) {
      setProbedDims(null)
      return
    }
    let cancelled = false
    void probeVideoFile(video.file, video)
      .then((info) => {
        if (cancelled) return
        const track = info.videoTracks.find((t) => t.width > 0 && t.height > 0)
        if (track) {
          setProbedDims({ width: track.width, height: track.height })
          setCustomWidthText(
            String(
              clampCustomDim(
                String(track.width),
                MIN_CUSTOM_DIM,
                MAX_CUSTOM_WIDTH,
                DEFAULT_CUSTOM_WIDTH,
              ),
            ),
          )
          setCustomHeightText(
            String(
              clampCustomDim(
                String(track.height),
                MIN_CUSTOM_DIM,
                MAX_CUSTOM_HEIGHT,
                DEFAULT_CUSTOM_HEIGHT,
              ),
            ),
          )
        }
      })
      .catch(() => {
        // Container metadata could not be probed; crop remains unavailable
      })
    return () => {
      cancelled = true
    }
  }, [video])

  const sourceWidth = video && video.width > 0 ? video.width : (probedDims?.width ?? 0)
  const sourceHeight = video && video.height > 0 ? video.height : (probedDims?.height ?? 0)
  const hasSourceDimensions = sourceWidth >= 2 && sourceHeight >= 2

  const cropRect = useMemo<VideoCropRect | null>(() => {
    if (!video || !hasSourceDimensions || aspect === 'original') {
      return null
    }
    const targetRatio = ASPECT_RATIOS[aspect]
    const srcRatio = sourceWidth / sourceHeight
    const maxEvenW = floorEven(sourceWidth)
    const maxEvenH = floorEven(sourceHeight)

    let cw: number
    let ch: number
    if (srcRatio > targetRatio) {
      ch = maxEvenH
      cw = Math.min(maxEvenW, floorEven(ch * targetRatio))
    } else {
      cw = maxEvenW
      ch = Math.min(maxEvenH, floorEven(cw / targetRatio))
    }

    const maxLeft = Math.max(0, sourceWidth - cw)
    const maxTop = Math.max(0, sourceHeight - ch)
    return {
      left: Math.min(maxLeft, Math.max(0, Math.round((maxLeft * posX) / 100))),
      top: Math.min(maxTop, Math.max(0, Math.round((maxTop * posY) / 100))),
      width: cw,
      height: ch,
    }
  }, [video, hasSourceDimensions, sourceWidth, sourceHeight, aspect, posX, posY])

  const handleExport = () => {
    if (!video) return
    let outWidth: number | undefined
    let outHeight: number | undefined

    if (resPreset === 'custom') {
      outWidth = clampCustomDim(
        customWidthText,
        MIN_CUSTOM_DIM,
        MAX_CUSTOM_WIDTH,
        sourceWidth > 0 ? sourceWidth : DEFAULT_CUSTOM_WIDTH,
      )
      outHeight = clampCustomDim(
        customHeightText,
        MIN_CUSTOM_DIM,
        MAX_CUSTOM_HEIGHT,
        sourceHeight > 0 ? sourceHeight : DEFAULT_CUSTOM_HEIGHT,
      )
      setCustomWidthText(String(outWidth))
      setCustomHeightText(String(outHeight))
    } else if (resPreset !== 'original') {
      const targetH = Number(resPreset)
      outHeight = ensureEven(targetH)
      if (cropRect) {
        const ratio = cropRect.width / Math.max(1, cropRect.height)
        outWidth = ensureEven(targetH * ratio)
      } else if (hasSourceDimensions) {
        const ratio = sourceWidth / Math.max(1, sourceHeight)
        outWidth = ensureEven(targetH * ratio)
      } else {
        outWidth = undefined
      }
    }

    void job.execute(({ engineMode, signal, onProgress }) =>
      runVideoJob(
        video.file,
        {
          format,
          crop: cropRect ?? undefined,
          width: outWidth,
          height: outHeight,
          fit: resPreset === 'custom' ? 'fill' : outWidth && outHeight ? 'contain' : undefined,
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
          setProbedDims(null)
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
                    value={hasSourceDimensions ? aspect : 'original'}
                    disabled={!hasSourceDimensions}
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
                  {!hasSourceDimensions && (
                    <p className="mt-1 text-[0.75rem] text-[var(--pt-ink-muted)]">
                      {copy.cropUnavailableHint}
                    </p>
                  )}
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
                        value={customWidthText}
                        onChange={(e) => setCustomWidthText(e.target.value)}
                        onBlur={() => {
                          const next = clampCustomDim(
                            customWidthText,
                            MIN_CUSTOM_DIM,
                            MAX_CUSTOM_WIDTH,
                            sourceWidth > 0 ? sourceWidth : DEFAULT_CUSTOM_WIDTH,
                          )
                          setCustomWidthText(String(next))
                        }}
                      />
                    </ToolField>
                    <ToolField label={copy.heightLabel}>
                      <ToolInput
                        type="number"
                        min="64"
                        max="2160"
                        step="2"
                        value={customHeightText}
                        onChange={(e) => setCustomHeightText(e.target.value)}
                        onBlur={() => {
                          const next = clampCustomDim(
                            customHeightText,
                            MIN_CUSTOM_DIM,
                            MAX_CUSTOM_HEIGHT,
                            sourceHeight > 0 ? sourceHeight : DEFAULT_CUSTOM_HEIGHT,
                          )
                          setCustomHeightText(String(next))
                        }}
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
                    {cropRect && sourceWidth > 0 && sourceHeight > 0 && (
                      <div
                        className="pointer-events-none absolute border-2 border-[var(--pt-accent)] shadow-[0_0_0_9999px_rgba(0,0,0,0.52)]"
                        style={{
                          left: `${(cropRect.left / sourceWidth) * 100}%`,
                          top: `${(cropRect.top / sourceHeight) * 100}%`,
                          width: `${(cropRect.width / sourceWidth) * 100}%`,
                          height: `${(cropRect.height / sourceHeight) * 100}%`,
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
