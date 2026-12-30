import {
  AlertTriangle,
  ArrowRight,
  Film,
  Repeat,
  Sparkles,
  Upload,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ToolBadge,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolSelect,
  cn,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { useRelayedFiles, useToolRelayScope } from '#/tools/omni/payloadRelay'
import { VideoDropzone } from '#/tools/video/VideoDropzone'
import {
  VideoEngineSelector,
  VideoProgressPanel,
} from '#/tools/video/VideoEngineBar'
import { VideoOutputCard } from '#/tools/video/VideoOutputCard'
import { VideoTimelineRange } from '#/tools/video/VideoTimelineRange'
import { useLoadedVideo } from '#/tools/video/useLoadedVideo'
import { createGifFromVideo, useVideoJob } from '#/tools/video/videoPipeline'
import { createSampleVideoFile } from '#/tools/video/videoUtils'

const VIDEO_EXT_RE = /\.(mp4|m4v|webm|mov|mkv|avi|flv|wmv|ogv|3gp|ts|mts|m2ts)$/i

function isVideoFile(file: File): boolean {
  return file.type.startsWith('video/') || VIDEO_EXT_RE.test(file.name)
}

const WIDTH_PRESETS = [
  { value: 320, label: '320 px', tag: 'Compact' },
  { value: 480, label: '480 px', tag: 'Standard' },
  { value: 640, label: '640 px', tag: 'Crisp' },
  { value: 800, label: '800 px', tag: 'Large' },
] as const

const COLOR_OPTIONS = [32, 64, 128, 256] as const

interface GifCopy {
  deckStandbyLabel: string
  deckSourceLabel: string
  deckTargetLabel: string
  deckDropPrompt: string
  deckColorsShort: string
  deckLoopShort: string
  uploadCta: string
  trySampleBtn: string
  loadingSample: string
  dropWhisper: string
  dropOverlayTitle: string
  invalidFileError: string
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
    deckStandbyLabel: 'STANDBY · ANIMATED GIF ENCODER',
    deckSourceLabel: 'Source Clip',
    deckTargetLabel: 'GIF Output Specs',
    deckDropPrompt: 'Load Video',
    deckColorsShort: 'Colors',
    deckLoopShort: 'Loop',
    uploadCta: 'Choose Video',
    trySampleBtn: 'Load Sample Video',
    loadingSample: 'Synthesizing…',
    dropWhisper: 'Drop MP4, MOV, MKV, WebM, AVI or FLV anywhere on stage',
    dropOverlayTitle: 'Drop video to convert to GIF',
    invalidFileError:
      'Unsupported file type. Please drop a video file (MP4, WebM, MOV, MKV, AVI, FLV).',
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
    deckStandbyLabel: '待命 · 高清 GIF 动图编码台',
    deckSourceLabel: '输入视频',
    deckTargetLabel: 'GIF 输出规格',
    deckDropPrompt: '载入视频',
    deckColorsShort: '色数',
    deckLoopShort: '循环',
    uploadCta: '选择视频',
    trySampleBtn: '加载示例视频',
    loadingSample: '生成示例中…',
    dropWhisper: '支持拖入 MP4、MOV、MKV、WebM、AVI、FLV 到舞台任意位置',
    dropOverlayTitle: '松开鼠标即可载入视频',
    invalidFileError:
      '不支持的文件类型，请拖入或选择视频文件（MP4、WebM、MOV、MKV、AVI、FLV）。',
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
    deckStandbyLabel: '待機中 · アニメーション GIF エンコーダー',
    deckSourceLabel: '入力動画',
    deckTargetLabel: 'GIF 出力設定',
    deckDropPrompt: '動画を選択',
    deckColorsShort: '色数',
    deckLoopShort: 'ループ',
    uploadCta: '動画を選択',
    trySampleBtn: 'サンプル動画を読み込む',
    loadingSample: 'サンプル生成中…',
    dropWhisper: 'MP4・MOV・MKV・WebM・AVI・FLV をここにドロップ',
    dropOverlayTitle: 'ドロップして GIF に変換',
    invalidFileError:
      '非対応のファイル形式です。動画ファイル（MP4・WebM・MOV・MKV・AVI・FLV）を選択してください。',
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
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const dragDepthRef = useRef(0)
  const mountedRef = useRef(true)

  const [startSec, setStartSec] = useState(0)
  const [endSec, setEndSec] = useState(3)
  const [currentTime, setCurrentTime] = useState(0)
  const [width, setWidth] = useState(480)
  const [fps, setFps] = useState(12)
  const [maxColors, setMaxColors] = useState(128)
  const [loop, setLoop] = useState(true)
  const [draggingFile, setDraggingFile] = useState(false)
  const [fileError, setFileError] = useState<string | null>(null)
  const [loadingSample, setLoadingSample] = useState(false)

  const { video, handleFile, clear } = useLoadedVideo((loaded) => {
    job.clearResult()
    setStartSec(0)
    setEndSec(loaded.duration > 0 ? Math.min(loaded.duration, 10) : 5)
    setCurrentTime(0)
  })

  const relayScope = useToolRelayScope()
  const relayEnabled = relayScope ? relayScope.isPrimaryStage : true

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  const acceptIncomingFiles = useCallback(
    (files: readonly File[]) => {
      const match = files.find(isVideoFile)
      if (!match) {
        setFileError(copy.invalidFileError)
        return
      }
      setFileError(null)
      handleFile(match)
    },
    [copy.invalidFileError, handleFile],
  )

  const acceptIncomingRef = useRef(acceptIncomingFiles)
  acceptIncomingRef.current = acceptIncomingFiles

  useRelayedFiles(
    relayScope?.toolId,
    (files) => {
      const match = files.find(isVideoFile)
      if (match) acceptIncomingRef.current([match])
    },
    { disabled: !relayEnabled || Boolean(video) },
  )

  const handleLoadSample = async () => {
    if (loadingSample) return
    setLoadingSample(true)
    setFileError(null)
    try {
      const sample = await createSampleVideoFile()
      if (!mountedRef.current) return
      handleFile(sample)
    } catch (err) {
      if (mountedRef.current) {
        setFileError(err instanceof Error ? err.message : String(err))
      }
    } finally {
      if (mountedRef.current) setLoadingSample(false)
    }
  }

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
    <div
      className="relative flex flex-1 flex-col gap-4"
      onDragEnter={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        dragDepthRef.current += 1
        setDraggingFile(true)
      }}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
      }}
      onDragLeave={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        dragDepthRef.current = Math.max(0, dragDepthRef.current - 1)
        if (dragDepthRef.current === 0) setDraggingFile(false)
      }}
      onDrop={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        dragDepthRef.current = 0
        setDraggingFile(false)
        if (e.dataTransfer.files.length > 0) {
          acceptIncomingFiles(Array.from(e.dataTransfer.files))
        }
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="video/*,.mkv,.mov,.avi,.flv,.webm,.mp4,.m4v"
        className="hidden"
        onChange={(e) => {
          const list = e.target.files
          if (list && list.length > 0) acceptIncomingFiles(Array.from(list))
          e.target.value = ''
        }}
      />

      {draggingFile && (
        <div
          className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center border-2 border-dashed border-[var(--pt-accent)] bg-[var(--pt-bg)]/85 backdrop-blur-sm"
          style={{ borderRadius: 'var(--pt-radius-card)' }}
        >
          <div className="flex flex-col items-center gap-2.5 text-center">
            <div
              className="flex h-12 w-12 items-center justify-center bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] shadow-lg"
              style={{ borderRadius: 'var(--pt-radius-pill)' }}
            >
              <Upload className="h-5 w-5" />
            </div>
            <p className="pt-display text-base font-bold text-[var(--pt-ink)]">
              {copy.dropOverlayTitle}
            </p>
          </div>
        </div>
      )}

      {fileError && (
        <div
          role="alert"
          className="mx-auto flex max-w-3xl items-start gap-2 border border-[var(--pt-danger)] bg-[var(--pt-surface-elevated)] px-3.5 py-2.5 text-xs text-[var(--pt-danger)]"
          style={{ borderRadius: 'var(--pt-radius-input)' }}
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{fileError}</span>
        </div>
      )}

      {!video ? (
        /* ==================== STATE 1: GIF MOTION DECK ==================== */
        <div className="relative overflow-x-clip py-2 sm:py-4 lg:my-auto">
          <div className="relative mx-auto max-w-[1160px]">
            <div className="mb-4 hidden items-center justify-between gap-4 px-1 lg:flex">
              <div className="inline-flex items-center gap-2 pt-mono text-[11px] font-bold tracking-[0.12em] text-[var(--pt-ink-muted)] uppercase">
                <span className="inline-block h-2 w-2 rounded-full bg-[var(--pt-accent)]" />
                <span>{copy.deckStandbyLabel}</span>
              </div>
              <VideoEngineSelector
                value={job.engineMode}
                onChange={job.setEngineMode}
                disabled={job.running}
              />
            </div>

            <div className="hidden items-stretch gap-5 lg:grid lg:grid-cols-[minmax(0,1.02fr)_180px_minmax(0,1.04fr)]">
              {/* Left Card: Cinema Clip Monitor */}
              <div
                className="flex -rotate-[0.75deg] flex-col border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 shadow-[0_24px_48px_rgba(0,0,0,0.12)] transition-transform duration-200 hover:rotate-0"
                style={{ borderRadius: 'var(--pt-radius-card)' }}
              >
                <div className="mb-3 flex items-center justify-between gap-2">
                  <span className="pt-label">IN · {copy.deckSourceLabel}</span>
                  <span className="pt-mono text-[10px] font-bold text-[var(--pt-ink-muted)]">
                    MP4 · MOV · WEBM
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="group/screen relative flex min-h-[250px] flex-1 cursor-pointer flex-col justify-between overflow-hidden border border-[var(--pt-border-strong)]/40 bg-[var(--pt-surface-dark)] p-5 text-left text-[var(--pt-surface-dark-ink)] transition-colors hover:border-[var(--pt-accent)]"
                  style={{ borderRadius: 'calc(var(--pt-radius-card) * 0.72)' }}
                >
                  <span aria-hidden="true" className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 border-t-2 border-l-2 border-white/25 group-hover/screen:border-[var(--pt-accent)]" />
                  <span aria-hidden="true" className="pointer-events-none absolute top-2.5 right-2.5 h-3.5 w-3.5 border-t-2 border-r-2 border-white/25 group-hover/screen:border-[var(--pt-accent)]" />
                  <span aria-hidden="true" className="pointer-events-none absolute bottom-2.5 left-2.5 h-3.5 w-3.5 border-b-2 border-l-2 border-white/25 group-hover/screen:border-[var(--pt-accent)]" />
                  <span aria-hidden="true" className="pointer-events-none absolute right-2.5 bottom-2.5 h-3.5 w-3.5 border-r-2 border-b-2 border-white/25 group-hover/screen:border-[var(--pt-accent)]" />

                  <div className="flex items-center justify-between gap-2 pt-mono text-[11px]">
                    <span className="inline-flex items-center gap-1.5 font-bold">
                      <span className="inline-block h-1.5 w-1.5 rounded-full bg-[var(--pt-accent)]" />
                      CLIP SEGMENT
                    </span>
                    <span className="text-[var(--pt-surface-dark-muted)]">00:00 → 00:06</span>
                  </div>

                  <div className="my-4 flex items-center justify-between gap-4">
                    <div>
                      <div className="pt-mono text-3xl font-black tracking-tighter xl:text-4xl">
                        .GIF
                      </div>
                      <div className="mt-1 pt-mono text-xs text-[var(--pt-surface-dark-muted)]">
                        {width}px · {fps} FPS · {maxColors} colors
                      </div>
                    </div>
                    <div
                      className="flex shrink-0 items-center gap-2 border border-white/15 bg-white/8 px-3 py-2 pt-mono text-[11px] font-bold tracking-wider transition-all group-hover/screen:border-[var(--pt-accent)] group-hover/screen:bg-[var(--pt-accent)] group-hover/screen:text-[var(--pt-accent-ink)]"
                      style={{ borderRadius: 'var(--pt-radius-pill)' }}
                    >
                      <Upload className="h-3.5 w-3.5" />
                      <span>{copy.deckDropPrompt}</span>
                    </div>
                  </div>

                  {/* Stylized Highlighted GIF Loop Bracket on Timeline */}
                  <div className="space-y-1.5">
                    <div className="relative h-5 w-full overflow-hidden rounded-sm bg-white/6">
                      <div
                        className="absolute inset-y-0 left-[18%] right-[32%] border-x-2 border-[var(--pt-accent)] bg-[var(--pt-accent)]/30"
                      />
                    </div>
                    <div className="flex justify-between pt-mono text-[10px] text-[var(--pt-surface-dark-muted)]">
                      <span>IN 00:01.2</span>
                      <span>OUT 00:07.2</span>
                    </div>
                  </div>
                </button>

                <div className="mt-3 flex items-center justify-between gap-2 px-1 pt-mono text-[10px] tracking-wider text-[var(--pt-ink-muted)] uppercase">
                  <span>MP4 · MOV · MKV · WEBM · AVI · FLV</span>
                  <Film className="h-3.5 w-3.5 shrink-0 opacity-70" />
                </div>
              </div>

              {/* Center Bus */}
              <div className="flex flex-col items-center justify-center gap-3 text-center">
                <div
                  className="border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5 pt-mono text-[10px] font-bold tracking-widest text-[var(--pt-ink-muted)] uppercase"
                  style={{ borderRadius: 'var(--pt-radius-pill)' }}
                >
                  VIDEO → GIF
                </div>
                <div className="flex w-full items-center">
                  <div className="h-px flex-1 border-t border-dashed border-[var(--pt-border-strong)]" />
                  <div
                    className="flex h-12 w-12 shrink-0 items-center justify-center border border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] shadow-md"
                    style={{ borderRadius: 'var(--pt-radius-pill)' }}
                  >
                    <ArrowRight className="h-5 w-5" />
                  </div>
                  <div className="h-px flex-1 border-t border-dashed border-[var(--pt-border-strong)]" />
                </div>
                <div
                  className="inline-flex items-center gap-1 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-3 py-1 pt-mono text-[11px] font-bold text-[var(--pt-ink)]"
                  style={{ borderRadius: 'var(--pt-radius-pill)' }}
                >
                  <span>
                    {width}px · {fps} FPS
                  </span>
                </div>
                <p className="px-1 text-[11px] text-[var(--pt-ink-muted)]">
                  {maxColors} colors · {loop ? copy.loopForever : '1×'}
                </p>
              </div>

              {/* Right Card: GIF Output Spec Cartridge */}
              <div
                className="flex rotate-[0.75deg] flex-col justify-between border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 shadow-[0_24px_48px_rgba(0,0,0,0.12)] transition-transform duration-200 hover:rotate-0"
                style={{ borderRadius: 'var(--pt-radius-card)' }}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="pt-label">OUT · {copy.deckTargetLabel}</span>
                    <span className="pt-mono text-[11px] font-bold text-[var(--pt-accent)]">
                      {width}px · {fps} FPS
                    </span>
                  </div>

                  {/* 2×2 Width Keycaps */}
                  <div className="grid grid-cols-2 gap-2">
                    {WIDTH_PRESETS.map((p) => {
                      const active = width === p.value
                      return (
                        <button
                          key={p.value}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setWidth(p.value)}
                          className={cn(
                            'flex cursor-pointer flex-col items-start border px-3 py-2.5 text-left transition-all',
                            active
                              ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] shadow-sm'
                              : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)] hover:border-[var(--pt-accent)]',
                          )}
                          style={{ borderRadius: 'var(--pt-radius-input)' }}
                        >
                          <span className="pt-mono text-sm font-black">{p.label}</span>
                          <span
                            className={cn(
                              'mt-0.5 text-[10.5px]',
                              active ? 'opacity-90' : 'text-[var(--pt-ink-muted)]',
                            )}
                          >
                            {p.tag}
                          </span>
                        </button>
                      )
                    })}
                  </div>

                  {/* Inline FPS Slider */}
                  <div className="space-y-1 pt-1">
                    <div className="flex items-center justify-between pt-mono text-[11px] font-semibold text-[var(--pt-ink-soft)]">
                      <span>{copy.fpsLabel(fps)}</span>
                    </div>
                    <input
                      type="range"
                      min={5}
                      max={24}
                      step={1}
                      value={fps}
                      onChange={(e) => setFps(Number(e.target.value))}
                      className="w-full accent-[var(--pt-accent)]"
                    />
                  </div>
                </div>

                {/* Bottom Micro-Switches (Colors + Loop) */}
                <div className="mt-3 space-y-2.5 border-t border-[var(--pt-border-subtle)] pt-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="pt-mono text-[10px] font-bold tracking-wider text-[var(--pt-ink-muted)] uppercase">
                        {copy.deckColorsShort}
                      </span>
                      <div
                        className="inline-flex items-center gap-0.5 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-0.5"
                        style={{ borderRadius: 'var(--pt-radius-pill)' }}
                      >
                        {COLOR_OPTIONS.map((c) => (
                          <button
                            key={c}
                            type="button"
                            aria-pressed={maxColors === c}
                            onClick={() => setMaxColors(c)}
                            className={cn(
                              'cursor-pointer px-2 py-0.5 pt-mono text-[10px] font-bold transition-colors',
                              maxColors === c
                                ? 'bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)] shadow-xs'
                                : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                            )}
                            style={{ borderRadius: 'var(--pt-radius-pill)' }}
                          >
                            {c}
                          </button>
                        ))}
                      </div>
                    </div>

                    <button
                      type="button"
                      aria-pressed={loop}
                      onClick={() => setLoop((v) => !v)}
                      className={cn(
                        'inline-flex cursor-pointer items-center gap-1 border px-2.5 py-1 pt-mono text-[10px] font-bold transition-colors',
                        loop
                          ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-accent)]'
                          : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-muted)]',
                      )}
                      style={{ borderRadius: 'var(--pt-radius-pill)' }}
                    >
                      <Repeat className="h-3 w-3" />
                      <span>{copy.deckLoopShort}</span>
                    </button>
                  </div>

                  <div
                    className="flex items-center justify-between gap-2 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-3 py-2"
                    style={{ borderRadius: 'var(--pt-radius-input)' }}
                  >
                    <span className="truncate pt-mono text-[11px] font-semibold text-[var(--pt-ink)]">
                      clip-{width}px-{fps}fps.gif
                    </span>
                    <span className="shrink-0 pt-mono text-[10px] font-bold text-[var(--pt-ink-muted)] uppercase">
                      {maxColors}C
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Mobile Compact Card */}
            <div
              className="border border-[var(--pt-border)] bg-[var(--pt-surface)] p-3.5 shadow-sm lg:hidden"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                {WIDTH_PRESETS.map((p) => (
                  <button
                    key={p.value}
                    type="button"
                    aria-pressed={width === p.value}
                    onClick={() => setWidth(p.value)}
                    className={cn(
                      'cursor-pointer border px-2.5 py-2 text-center pt-mono text-xs font-bold',
                      width === p.value
                        ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                        : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)]',
                    )}
                    style={{ borderRadius: 'var(--pt-radius-input)' }}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <div className="mt-3 space-y-1">
                <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                  {copy.fpsLabel(fps)}
                </span>
                <input
                  type="range"
                  min={5}
                  max={24}
                  step={1}
                  value={fps}
                  onChange={(e) => setFps(Number(e.target.value))}
                  className="w-full accent-[var(--pt-accent)]"
                />
              </div>
            </div>

            {/* Primary Launch CTA */}
            <div className="mt-5 flex flex-col items-center gap-2.5 lg:mt-8">
              <div className="flex w-full flex-col items-center justify-center gap-2.5 sm:w-auto sm:flex-row">
                <ToolButton
                  variant="primary"
                  className="w-full px-9 py-3.5 text-sm sm:w-auto"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload className="h-4 w-4" />
                  <span>{copy.uploadCta}</span>
                </ToolButton>
                <ToolButton
                  variant="secondary"
                  className="w-full px-5 py-3.5 sm:w-auto"
                  disabled={loadingSample}
                  onClick={() => void handleLoadSample()}
                >
                  <Sparkles className="h-3.5 w-3.5 text-[var(--pt-accent)]" />
                  <span>{loadingSample ? copy.loadingSample : copy.trySampleBtn}</span>
                </ToolButton>
              </div>
              <p className="text-center text-xs text-[var(--pt-ink-muted)]">
                {copy.dropWhisper}
              </p>
            </div>
          </div>
        </div>
      ) : (
        /* ==================== STATE 2: WORKING GIF STUDIO ==================== */
        <div className="space-y-4">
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
                      size="sm"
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
                      size="sm"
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
        </div>
      )}
    </div>
  )
}
