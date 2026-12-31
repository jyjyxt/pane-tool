import { Crop, Sparkles, Upload } from 'lucide-react'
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
import { useVideoStageInput } from '#/tools/video/useVideoStageInput'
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
    resOriginal: 'Auto',
    resCustom: 'Custom',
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
    resOriginal: '原尺寸',
    resCustom: '自定义',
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
    resOriginal: '自動',
    resCustom: 'カスタム',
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

  const stage = useVideoStageInput({
    onFile: handleFile,
    hasVideo: Boolean(video),
  })

  const previewRatio = aspect === 'original' ? 16 / 9 : ASPECT_RATIOS[aspect]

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
            <Crop className="h-8 w-8" />
          </div>
          <div className="text-lg font-extrabold tracking-tight text-[var(--pt-ink)]">
            {stage.stageCopy.dropOverlay}
          </div>
        </div>
      )}

      {/* STATE 1: EMPTY — Video Geometry & Crop Deck */}
      {!video && (
        <div className="flex flex-col items-center gap-4 px-2 py-2 lg:my-auto">
          <div className="hidden w-full max-w-[1200px] grid-cols-[minmax(0,1.15fr)_auto_minmax(0,1fr)] items-center gap-4 lg:grid">
            {/* LEFT CARD — Aspect Crop Frame Viewfinder */}
            <button
              type="button"
              onClick={stage.openFilePicker}
              className="group relative flex cursor-pointer flex-col overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 text-left shadow-[var(--pt-shadow-card)] transition-all hover:border-[var(--pt-accent)] hover:shadow-md"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  <Crop className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  {copy.previewEyebrow}
                </span>
                <span className="rounded bg-[var(--pt-surface-alt)] px-2 py-0.5 pt-mono text-[0.75rem] font-semibold text-[var(--pt-ink-muted)] uppercase">
                  {aspect === 'original' ? 'ORIG' : aspect} ·{' '}
                  {resPreset === 'original'
                    ? 'AUTO'
                    : resPreset === 'custom'
                      ? `${customWidthText || '?'}×${customHeightText || '?'}`
                      : `${resPreset}P`}
                </span>
              </div>

              <div
                className="relative flex aspect-[16/10] w-full items-center justify-center overflow-hidden border border-white/10 bg-[#12151e] p-4"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <div
                  className="relative flex max-h-full max-w-full items-center justify-center border-2 border-[var(--pt-accent)] bg-white/10 transition-all duration-200"
                  style={{
                    aspectRatio: `${previewRatio}`,
                    height: previewRatio >= 1.2 ? '72%' : '88%',
                  }}
                >
                  <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3 opacity-30">
                    {Array.from({ length: 9 }).map((_, idx) => (
                      <div key={idx} className="border border-white/50" />
                    ))}
                  </div>
                  <span className="rounded bg-black/70 px-2 py-0.5 pt-mono text-[0.75rem] font-bold text-white">
                    {aspect === 'original' ? 'ORIGINAL' : aspect}
                  </span>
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
                <Crop className="h-4 w-4" />
              </div>
              <span className="rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5 pt-mono text-[0.75rem] font-bold tracking-wider text-[var(--pt-ink-soft)] uppercase">
                {aspect === 'original' ? 'RESIZE' : aspect} → {format.toUpperCase()}
              </span>
            </div>

            {/* RIGHT CARD — Aspect & Resolution Cartridge */}
            <div
              className="flex flex-col justify-between gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 shadow-[var(--pt-shadow-card)]"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="space-y-1.5">
                <span className="pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  {copy.aspectLabel}
                </span>
                <div className="grid grid-cols-4 gap-1.5">
                  {(['original', '16:9', '9:16', '1:1', '4:3', '4:5', '21:9'] as AspectPreset[]).map(
                    (p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setAspect(p)}
                        className={`cursor-pointer border py-1.5 pt-mono text-xs font-bold transition-colors ${
                          aspect === p
                            ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                            : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)] hover:border-[var(--pt-border-strong)]'
                        }`}
                        style={{ borderRadius: 'var(--pt-radius-input)' }}
                      >
                        {p === 'original' ? 'ORIG' : p}
                      </button>
                    ),
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  {copy.resolutionLabel}
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      ['original', copy.resOriginal],
                      ['2160', '4K'],
                      ['1080', '1080p'],
                      ['720', '720p'],
                      ['480', '480p'],
                      ['custom', copy.resCustom],
                    ] as Array<[ResolutionPreset, string]>
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setResPreset(id)}
                      className={`cursor-pointer truncate border px-2 py-1.5 pt-mono text-xs font-bold transition-colors ${
                        resPreset === id
                          ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-ink)]'
                          : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-muted)] hover:border-[var(--pt-border-strong)]'
                      }`}
                      style={{ borderRadius: 'var(--pt-radius-input)' }}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {resPreset === 'custom' && (
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <ToolInput
                      size="sm"
                      type="number"
                      min="64"
                      max="3840"
                      step="2"
                      value={customWidthText}
                      placeholder={copy.widthLabel}
                      onChange={(e) => setCustomWidthText(e.target.value)}
                      onBlur={() =>
                        setCustomWidthText(
                          String(
                            clampCustomDim(
                              customWidthText,
                              MIN_CUSTOM_DIM,
                              MAX_CUSTOM_WIDTH,
                              DEFAULT_CUSTOM_WIDTH,
                            ),
                          ),
                        )
                      }
                    />
                    <ToolInput
                      size="sm"
                      type="number"
                      min="64"
                      max="2160"
                      step="2"
                      value={customHeightText}
                      placeholder={copy.heightLabel}
                      onChange={(e) => setCustomHeightText(e.target.value)}
                      onBlur={() =>
                        setCustomHeightText(
                          String(
                            clampCustomDim(
                              customHeightText,
                              MIN_CUSTOM_DIM,
                              MAX_CUSTOM_HEIGHT,
                              DEFAULT_CUSTOM_HEIGHT,
                            ),
                          ),
                        )
                      }
                    />
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <span className="pt-mono text-[0.75rem] font-bold tracking-[0.14em] text-[var(--pt-ink-muted)] uppercase">
                  {copy.formatLabel}
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['mp4', 'webm', 'mov'] as VideoContainerFormat[]).map((fmt) => (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => setFormat(fmt)}
                      className={`cursor-pointer border py-1.5 pt-mono text-xs font-bold uppercase transition-colors ${
                        format === fmt
                          ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                          : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)] hover:border-[var(--pt-border-strong)]'
                      }`}
                      style={{ borderRadius: 'var(--pt-radius-input)' }}
                    >
                      {fmt}
                    </button>
                  ))}
                </div>
              </div>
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
              <Crop className="h-7 w-7 text-[var(--pt-accent)]" />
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

      {/* STATE 2: ACTIVE — Video Loaded Resize & Crop */}
      {video && (
        <>
          <VideoDropzone
            onFile={handleFile}
            compact
            currentVideo={video}
            onClear={() => {
              setProbedDims(null)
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
                    size="sm"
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

                <ToolField label={copy.resolutionLabel}>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        ['original', copy.resOriginal],
                        ['2160', '4K'],
                        ['1080', '1080p'],
                        ['720', '720p'],
                        ['480', '480p'],
                        ['custom', copy.resCustom],
                      ] as Array<[ResolutionPreset, string]>
                    ).map(([id, label]) => (
                      <ToolButton
                        key={id}
                        size="sm"
                        variant={resPreset === id ? 'primary' : 'secondary'}
                        onClick={() => setResPreset(id)}
                      >
                        {label}
                      </ToolButton>
                    ))}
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

                {resPreset === 'custom' && (
                  <div className="grid grid-cols-2 gap-3">
                    <ToolField label={copy.widthLabel}>
                      <ToolInput
                        size="sm"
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
                        size="sm"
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
                  <div className="relative inline-block max-h-[44svh] max-w-full">
                    <video
                      src={video.url}
                      controls
                      playsInline
                      className="block max-h-[44svh] max-w-full"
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
