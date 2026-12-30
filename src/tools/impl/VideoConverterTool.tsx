import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Download,
  Film,
  Loader2,
  Play,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
  VolumeX,
  X,
  Zap,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ToolButton,
  ToolField,
  ToolSelect,
  cn,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { useRelayedFiles, useToolRelayScope } from '#/tools/omni/payloadRelay'
import {
  EngineResultBadge,
  VideoEngineSelector,
} from '#/tools/video/VideoEngineBar'
import {
  VIDEO_FORMAT_META,
  type VideoContainerFormat,
  type VideoProgressEvent,
  type VideoQualityPreset,
} from '#/tools/video/types'
import { useLoadedVideo } from '#/tools/video/useLoadedVideo'
import { runVideoJob, useVideoJob } from '#/tools/video/videoPipeline'
import {
  createSampleVideoFile,
  describeSizeDelta,
  downloadBlob,
  formatBytes,
  formatDuration,
} from '#/tools/video/videoUtils'

const VIDEO_EXT_RE = /\.(mp4|m4v|webm|mov|mkv|avi|flv|wmv|ogv|3gp|ts|mts|m2ts)$/i

const CONTAINER_ORDER: readonly VideoContainerFormat[] = ['mp4', 'webm', 'mov', 'mkv']

interface DemoSourcePreset {
  id: 'mov' | 'mkv' | 'avi'
  ext: string
  filename: string
  meta: string
  sizeText: string
  timecode: string
  durationTc: string
  playheadPct: number
  usesFfmpeg: boolean
}

const DEMO_SOURCES: readonly DemoSourcePreset[] = [
  {
    id: 'mov',
    ext: 'MOV',
    filename: 'iPhone_clip.mov',
    meta: '1080p · 60fps',
    sizeText: '84.2 MB',
    timecode: '00:00:09:14',
    durationTc: '00:00:24:00',
    playheadPct: 40,
    usesFfmpeg: false,
  },
  {
    id: 'mkv',
    ext: 'MKV',
    filename: 'screen_rec.mkv',
    meta: '1440p · 30fps',
    sizeText: '146 MB',
    timecode: '00:00:41:06',
    durationTc: '00:01:12:00',
    playheadPct: 58,
    usesFfmpeg: false,
  },
  {
    id: 'avi',
    ext: 'AVI',
    filename: 'archive_cam.avi',
    meta: '720p · 30fps',
    sizeText: '62.5 MB',
    timecode: '00:00:19:22',
    durationTc: '00:00:48:00',
    playheadPct: 42,
    usesFfmpeg: true,
  },
] as const

const DECK_QUALITY_KEYS: ReadonlyArray<{
  value: VideoQualityPreset
  code: 'MAX' | 'HIGH' | 'LITE'
}> = [
  { value: 'very-high', code: 'MAX' },
  { value: 'high', code: 'HIGH' },
  { value: 'medium', code: 'LITE' },
] as const

interface FormatTagMeta {
  short: string
  codec: string
}

const FORMAT_SHORT: Record<VideoContainerFormat, FormatTagMeta> = {
  mp4: { short: 'MP4', codec: 'H.264 / AAC' },
  webm: { short: 'WebM', codec: 'VP9 / Opus' },
  mov: { short: 'MOV', codec: 'QuickTime' },
  mkv: { short: 'MKV', codec: 'Matroska' },
}

interface ConverterCopy {
  // Landing / Upload
  uploadCta: string
  dropWhisper: string
  dropOverlayTitle: string
  trySampleBtn: string
  loadingSample: string
  invalidFileError: string
  demoSourceLabel: string
  demoTargetLabel: string
  demoFastPill: string
  demoFfmpegPill: string
  demoFastSpeed: string
  demoFfmpegSpeed: string
  deckStandbyLabel: string
  deckDropPrompt: string
  deckQualityShort: string
  deckMuteShort: string
  formatDescMp4: string
  formatDescWebm: string
  formatDescMov: string
  formatDescMkv: string

  // Top Strip & Cards
  replaceVideo: string
  clearAll: string
  sourceEyebrow: string
  targetEyebrow: string
  outputReadyEyebrow: string
  tabSource: string
  tabOutput: string
  nonPlayableBadge: string
  nonPlayableTitle: (ext: string) => string
  nonPlayableHint: string

  // Strategy & Actions
  convertBtn: (ext: string) => string
  reconvertBtn: (ext: string) => string
  downloadBtn: (ext: string) => string
  downloadPrevBtn: string
  cancelBtn: string
  moreOptions: string
  strategyRemux: string
  strategyRemuxHint: string
  strategyTranscode: string
  strategyTranscodeHint: string
  staleNotice: string
  savedBadge: (pct: string) => string
  largerBadge: (pct: string) => string
  mutedTag: string
  fpsTag: (fps: number) => string

  // Progress & Notices
  stagePreparing: string
  stageLoadingFfmpeg: string
  stageProcessing: string
  stageFinalizing: string
  fallbackHint: (reason: string) => string
  convertingTitle: string

  // Advanced Drawer Fields
  formatLabel: string
  modeLabel: string
  modeSmart: string
  modeTranscode: string
  qualityLabel: string
  qualityRemuxHint: string
  qualityVeryHigh: string
  qualityHigh: string
  qualityMedium: string
  qualityLow: string
  qualityVeryLow: string
  fpsLabel: string
  fpsOriginal: string
  muteAudio: string
}

const CONVERTER_COPY: Record<LocaleId, ConverterCopy> = {
  en: {
    uploadCta: 'Choose or Drop Video',
    dropWhisper: 'MP4, MOV, MKV, WebM, AVI, FLV, TS, 3GP',
    dropOverlayTitle: 'Release to load video',
    trySampleBtn: 'Try sample video',
    loadingSample: 'Preparing sample…',
    invalidFileError:
      'Unsupported file type. Please choose a video file (MP4, MOV, MKV, WebM, AVI, FLV).',
    demoSourceLabel: 'Source Video',
    demoTargetLabel: 'Target Output',
    demoFastPill: 'Smart Remux',
    demoFfmpegPill: 'FFmpeg Compat',
    demoFastSpeed: 'Lossless copy · ~1–3s',
    demoFfmpegSpeed: 'Auto FFmpeg.wasm fallback',
    deckStandbyLabel: 'TRANSCODE DECK · READY',
    deckDropPrompt: 'CLICK OR DROP VIDEO',
    deckQualityShort: 'QUALITY',
    deckMuteShort: 'MUTE',
    formatDescMp4: 'Universal playback across phones, browsers, and editors.',
    formatDescWebm: 'Compact open web format powered by VP9 & Opus.',
    formatDescMov: 'Apple QuickTime container for macOS, iOS, and Final Cut.',
    formatDescMkv: 'Flexible Matroska container for multi-track archival.',

    replaceVideo: 'Replace',
    clearAll: 'Clear',
    sourceEyebrow: 'Source',
    targetEyebrow: 'Target Output',
    outputReadyEyebrow: 'Converted Output',
    tabSource: 'Original',
    tabOutput: 'Converted',
    nonPlayableBadge: 'FFmpeg Ready',
    nonPlayableTitle: (ext) => `${ext} Container Loaded`,
    nonPlayableHint:
      'Browser cannot play this container natively — convert to MP4 or WebM via our local FFmpeg engine to preview and share.',

    convertBtn: (ext) => `Convert to ${ext}`,
    reconvertBtn: (ext) => `Re-convert to ${ext}`,
    downloadBtn: (ext) => `Download ${ext}`,
    downloadPrevBtn: 'Download Previous',
    cancelBtn: 'Cancel',
    moreOptions: 'Options',
    strategyRemux: 'Smart Remux',
    strategyRemuxHint: 'Copies compatible streams losslessly in seconds.',
    strategyTranscode: 'Re-encode',
    strategyTranscodeHint: 'Re-encodes video stream with your selected quality & FPS.',
    staleNotice: 'Settings changed — re-convert to update the output file.',
    savedBadge: (pct) => `-${pct}%`,
    largerBadge: (pct) => `+${pct}%`,
    mutedTag: 'Muted',
    fpsTag: (fps) => `${fps} FPS`,

    stagePreparing: 'Inspecting media streams…',
    stageLoadingFfmpeg: 'Loading FFmpeg.wasm (~31 MB, cached)…',
    stageProcessing: 'Converting video…',
    stageFinalizing: 'Finalizing container…',
    fallbackHint: (reason) => `Auto-switched to FFmpeg compatibility engine: ${reason}`,
    convertingTitle: 'Converting Video…',

    formatLabel: 'Output Container',
    modeLabel: 'Conversion Strategy',
    modeSmart: 'Smart Remux (Fast lossless copy when compatible)',
    modeTranscode: 'Always Re-encode (Maximum compatibility)',
    qualityLabel: 'Encoding Quality',
    qualityRemuxHint: 'Applied when re-encoding',
    qualityVeryHigh: 'Very High (Archival)',
    qualityHigh: 'High (Recommended)',
    qualityMedium: 'Medium (Balanced)',
    qualityLow: 'Low (Compact)',
    qualityVeryLow: 'Very Low (Smallest)',
    fpsLabel: 'Frame Rate',
    fpsOriginal: 'Keep Original',
    muteAudio: 'Remove audio track',
  },
  'zh-CN': {
    uploadCta: '选择或拖入视频',
    dropWhisper: '支持 MP4、MOV、MKV、WebM、AVI、FLV、TS、3GP',
    dropOverlayTitle: '松手即可载入视频',
    trySampleBtn: '用示例视频试一下',
    loadingSample: '生成示例中…',
    invalidFileError:
      '不支持的文件类型，请选择视频文件（MP4、MOV、MKV、WebM、AVI、FLV）。',
    demoSourceLabel: '源文件',
    demoTargetLabel: '目标格式',
    demoFastPill: '智能无损直拷',
    demoFfmpegPill: 'FFmpeg 兼容兜底',
    demoFastSpeed: '兼容流秒级换壳 · 零画损',
    demoFfmpegSpeed: '冷门封装自动调用 FFmpeg.wasm',
    deckStandbyLabel: '视频转码台 · 就绪',
    deckDropPrompt: '点击或拖入视频载入',
    deckQualityShort: '画质',
    deckMuteShort: '静音',
    formatDescMp4: '通用性最强，微信、手机、网页与剪辑软件全兼容。',
    formatDescWebm: '网页轻量格式（VP9 / Opus），适合在线播放与嵌入。',
    formatDescMov: '苹果 QuickTime 封装，适合 macOS / iOS / Final Cut。',
    formatDescMkv: '开源全能容器，适合高清归档与多轨封装。',

    replaceVideo: '更换视频',
    clearAll: '清空',
    sourceEyebrow: '源文件',
    targetEyebrow: '目标输出',
    outputReadyEyebrow: '转换完成',
    tabSource: '原片',
    tabOutput: '成品',
    nonPlayableBadge: 'FFmpeg 就绪',
    nonPlayableTitle: (ext) => `已载入 ${ext} 视频`,
    nonPlayableHint:
      '浏览器无法直接预览该封装格式；点击转换后将自动调用本地 FFmpeg 兼容引擎，输出可直接播放的成品。',

    convertBtn: (ext) => `转换为 ${ext}`,
    reconvertBtn: (ext) => `重新转为 ${ext}`,
    downloadBtn: (ext) => `下载 ${ext}`,
    downloadPrevBtn: '下载上次成品',
    cancelBtn: '取消',
    moreOptions: '高级参数',
    strategyRemux: '智能转封装',
    strategyRemuxHint: '编码兼容时直接拷贝音视频流，极速且无画质损耗。',
    strategyTranscode: '重新编码',
    strategyTranscodeHint: '按所选画质与帧率重新编码，保证最高兼容性。',
    staleNotice: '参数已修改，点击重新转换以生成新的输出文件。',
    savedBadge: (pct) => `省 ${pct}%`,
    largerBadge: (pct) => `+${pct}%`,
    mutedTag: '已静音',
    fpsTag: (fps) => `${fps} FPS`,

    stagePreparing: '正在解析媒体流…',
    stageLoadingFfmpeg: '首次加载 FFmpeg.wasm 核心（约 31 MB，自动缓存）…',
    stageProcessing: '正在转换视频…',
    stageFinalizing: '正在封装输出文件…',
    fallbackHint: (reason) => `已自动切换至 FFmpeg 兼容引擎：${reason}`,
    convertingTitle: '正在转换…',

    formatLabel: '目标封装格式',
    modeLabel: '转换策略',
    modeSmart: '智能转封装（兼容时直接拷贝流，极速）',
    modeTranscode: '强制重新编码（兼容性最佳）',
    qualityLabel: '编码画质',
    qualityRemuxHint: '仅重新编码时生效',
    qualityVeryHigh: '极高画质',
    qualityHigh: '高画质（推荐）',
    qualityMedium: '均衡画质',
    qualityLow: '紧凑体积',
    qualityVeryLow: '极小体积',
    fpsLabel: '帧率',
    fpsOriginal: '保持原始帧率',
    muteAudio: '同时移除音轨',
  },
  ja: {
    uploadCta: '動画を選択 / ドロップ',
    dropWhisper: 'MP4・MOV・MKV・WebM・AVI・FLV・TS・3GP 対応',
    dropOverlayTitle: 'ドロップして動画を読み込む',
    trySampleBtn: 'サンプル動画で試す',
    loadingSample: 'サンプル生成中…',
    invalidFileError:
      '非対応のファイル形式です。動画ファイル（MP4・MOV・MKV・WebM・AVI・FLV）を選択してください。',
    demoSourceLabel: 'ソース動画',
    demoTargetLabel: '変換先フォーマット',
    demoFastPill: 'スマート変換',
    demoFfmpegPill: 'FFmpeg 互換',
    demoFastSpeed: '互換時は無劣化リマックスで高速',
    demoFfmpegSpeed: '非ネイティブ形式は FFmpeg.wasm で自動対応',
    deckStandbyLabel: '動画変換デッキ · 待機中',
    deckDropPrompt: 'クリック / ドロップで読込',
    deckQualityShort: '画質',
    deckMuteShort: '無音',
    formatDescMp4: 'スマホ・ブラウザ・編集ソフトで最も汎用的な形式。',
    formatDescWebm: 'VP9 / Opus 採用の軽量 Web 向けオープン形式。',
    formatDescMov: 'macOS・iOS・Final Cut 向けの QuickTime 形式。',
    formatDescMkv: '高品質アーカイブ向けの高機能 Matroska コンテナ。',

    replaceVideo: '差し替え',
    clearAll: 'クリア',
    sourceEyebrow: 'ソース',
    targetEyebrow: '出力設定',
    outputReadyEyebrow: '変換完了',
    tabSource: '元動画',
    tabOutput: '変換後',
    nonPlayableBadge: 'FFmpeg 待機中',
    nonPlayableTitle: (ext) => `${ext} ファイルを読み込み済み`,
    nonPlayableHint:
      'このコンテナはブラウザで直接再生できません。変換を実行すると FFmpeg 互換エンジンで再生可能な形式に出力します。',

    convertBtn: (ext) => `${ext} に変換`,
    reconvertBtn: (ext) => `${ext} に再変換`,
    downloadBtn: (ext) => `${ext} を保存`,
    downloadPrevBtn: '前回の出力を保存',
    cancelBtn: 'キャンセル',
    moreOptions: '詳細設定',
    strategyRemux: 'スマート変換',
    strategyRemuxHint: '互換ストリーム時は無劣化のまま高速リマックスします。',
    strategyTranscode: '再エンコード',
    strategyTranscodeHint: '指定した画質・FPS で再エンコードし最大互換性を確保します。',
    staleNotice: '設定が変更されました。再変換すると最新の出力が生成されます。',
    savedBadge: (pct) => `-${pct}%`,
    largerBadge: (pct) => `+${pct}%`,
    mutedTag: '無音',
    fpsTag: (fps) => `${fps} FPS`,

    stagePreparing: 'ストリームを解析中…',
    stageLoadingFfmpeg: 'FFmpeg.wasm コア読込中（約31MB・キャッシュ対応）…',
    stageProcessing: '動画を変換中…',
    stageFinalizing: '出力ファイルを生成中…',
    fallbackHint: (reason) => `FFmpeg 互換エンジンに自動切替: ${reason}`,
    convertingTitle: '動画を変換中…',

    formatLabel: '出力コンテナ形式',
    modeLabel: '変換モード',
    modeSmart: 'スマート変換（互換時は高速リマックス）',
    modeTranscode: '常に再エンコード（最大互換性）',
    qualityLabel: 'エンコード品質',
    qualityRemuxHint: '再エンコード時に適用',
    qualityVeryHigh: '最高画質',
    qualityHigh: '高画質（推奨）',
    qualityMedium: '標準（バランス）',
    qualityLow: '低画質（軽量）',
    qualityVeryLow: '最小サイズ',
    fpsLabel: 'フレームレート',
    fpsOriginal: '元のまま維持',
    muteAudio: '音声トラックを削除',
  },
}

function isVideoFile(file: File): boolean {
  return file.type.startsWith('video/') || VIDEO_EXT_RE.test(file.name)
}

function getFileExtBadge(filename: string): string {
  const match = filename.match(/\.([^.]+)$/)
  if (!match) return 'VIDEO'
  return match[1].slice(0, 6).toUpperCase()
}

function getStageText(progress: VideoProgressEvent | null, copy: ConverterCopy): string {
  if (!progress) return copy.stagePreparing
  if (progress.stage === 'loading-ffmpeg') return copy.stageLoadingFfmpeg
  if (progress.stage === 'finalizing') return copy.stageFinalizing
  if (progress.stage === 'preparing') return copy.stagePreparing
  return copy.stageProcessing
}

function getFormatDescription(format: VideoContainerFormat, copy: ConverterCopy): string {
  if (format === 'mp4') return copy.formatDescMp4
  if (format === 'webm') return copy.formatDescWebm
  if (format === 'mov') return copy.formatDescMov
  return copy.formatDescMkv
}

export function VideoConverterTool() {
  const copy = useLocalizedCopy(CONVERTER_COPY)
  const copyRef = useRef(copy)
  copyRef.current = copy

  const job = useVideoJob()
  const clearJobResultRef = useRef(job.clearResult)
  clearJobResultRef.current = job.clearResult

  const [format, setFormat] = useState<VideoContainerFormat>('mp4')
  const [quality, setQuality] = useState<VideoQualityPreset>('high')
  const [fps, setFps] = useState<number>(0)
  const [forceTranscode, setForceTranscode] = useState(false)
  const [mute, setMute] = useState(false)
  const [advancedOpen, setAdvancedOpen] = useState(false)

  const [demoSourceIdx, setDemoSourceIdx] = useState(0)
  const [mobileView, setMobileView] = useState<'source' | 'output'>('source')
  const [completedConfigKey, setCompletedConfigKey] = useState<string | null>(null)
  const [completedFormat, setCompletedFormat] = useState<VideoContainerFormat | null>(null)
  const [loadingSample, setLoadingSample] = useState(false)
  const [draggingFile, setDraggingFile] = useState(false)
  const [fileError, setFileError] = useState<string | null>(null)

  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const dragDepthRef = useRef(0)
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  const { video, handleFile, clear } = useLoadedVideo(() => {
    clearJobResultRef.current()
    setCompletedConfigKey(null)
    setCompletedFormat(null)
    setMobileView('source')
    setFileError(null)
  })

  const relayScope = useToolRelayScope()
  const relayEnabled = relayScope ? relayScope.isPrimaryStage : true

  const acceptIncomingFiles = useCallback(
    (files: File[]) => {
      const match = files.find(isVideoFile)
      if (!match) {
        setFileError(copyRef.current.invalidFileError)
        return
      }
      setFileError(null)
      void handleFile(match)
    },
    [handleFile],
  )

  const acceptIncomingRef = useRef(acceptIncomingFiles)
  acceptIncomingRef.current = acceptIncomingFiles

  useRelayedFiles(
    relayScope?.toolId,
    (files) => {
      const match = files.find(isVideoFile)
      if (match) {
        acceptIncomingRef.current([match])
      }
    },
    { disabled: !relayEnabled },
  )

  const handleLoadSample = async () => {
    if (loadingSample) return
    setLoadingSample(true)
    setFileError(null)
    try {
      const sample = await createSampleVideoFile()
      if (!mountedRef.current) return
      await handleFile(sample)
    } catch (err) {
      if (mountedRef.current) {
        setFileError(err instanceof Error ? err.message : String(err))
      }
    } finally {
      if (mountedRef.current) {
        setLoadingSample(false)
      }
    }
  }

  const handleClear = () => {
    clear()
    job.clearResult()
    setCompletedConfigKey(null)
    setCompletedFormat(null)
    setMobileView('source')
    setFileError(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const currentConfigKey = `${format}|${quality}|${fps}|${forceTranscode}|${mute}|${job.engineMode}`
  const hasResult = Boolean(job.result)
  const isResultFresh = Boolean(job.result && completedConfigKey === currentConfigKey)
  const isResultStale = Boolean(job.result && completedConfigKey !== currentConfigKey)

  const needsTranscode = forceTranscode || fps > 0
  const hasAdvancedActive =
    forceTranscode ||
    fps > 0 ||
    mute ||
    quality !== 'high' ||
    job.engineMode !== 'auto'

  const handleConvert = async () => {
    if (!video || job.running) return
    const targetFormat = format
    const snapshotKey = currentConfigKey
    const res = await job.execute(({ engineMode, signal, onProgress }) =>
      runVideoJob(
        video.file,
        {
          format: targetFormat,
          quality: needsTranscode ? quality : undefined,
          frameRate: fps > 0 ? fps : undefined,
          mute,
          fastCopy: !needsTranscode,
          forceTranscode,
          filenameSuffix: `-${targetFormat}`,
        },
        { engineMode, signal, onProgress },
      ),
    )
    if (res && mountedRef.current) {
      setCompletedConfigKey(snapshotKey)
      setCompletedFormat(targetFormat)
      setMobileView('output')
    }
  }

  const handleDownload = () => {
    if (!job.result) return
    downloadBlob(job.result.blob, job.result.filename)
  }

  const sourceExt = video ? getFileExtBadge(video.name) : ''
  const targetMeta = FORMAT_SHORT[format]
  const outputFormatLabel = completedFormat
    ? FORMAT_SHORT[completedFormat].short
    : targetMeta.short
  const sizeDelta =
    video && job.result ? describeSizeDelta(video.size, job.result.size) : null
  const pct = job.progress
    ? Math.round(Math.min(1, Math.max(0, job.progress.progress)) * 100)
    : 0
  const stageText = getStageText(job.progress, copy)

  const activeDemo = DEMO_SOURCES[demoSourceIdx] ?? DEMO_SOURCES[0]
  const demoBase = activeDemo.filename.replace(/\.[^.]+$/, '')
  const demoOutputName = `${demoBase}-${format}.${VIDEO_FORMAT_META[format].ext}`
  const demoNeedsFfmpeg = activeDemo.usesFfmpeg

  const formatButtons = (
    <div
      role="radiogroup"
      aria-label={copy.formatLabel}
      className="grid grid-cols-4 gap-1.5"
    >
      {CONTAINER_ORDER.map((key) => {
        const active = format === key
        const meta = FORMAT_SHORT[key]
        return (
          <button
            key={key}
            type="button"
            role="radio"
            aria-checked={active}
            disabled={job.running}
            onClick={() => setFormat(key)}
            className={cn(
              'flex cursor-pointer flex-col items-center justify-center border px-2 py-2 text-center transition-all disabled:cursor-not-allowed disabled:opacity-50',
              active
                ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] shadow-sm'
                : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)] hover:border-[var(--pt-accent)]',
            )}
            style={{ borderRadius: 'var(--pt-radius-input)' }}
          >
            <span className="pt-mono text-xs font-extrabold tracking-wide">
              {meta.short}
            </span>
            <span
              className={cn(
                'mt-0.5 hidden pt-mono text-[10px] sm:block',
                active ? 'opacity-85' : 'text-[var(--pt-ink-muted)]',
              )}
            >
              {meta.codec}
            </span>
          </button>
        )
      })}
    </div>
  )

  const advancedDrawer = advancedOpen && (
    <div
      className="mx-auto max-w-5xl border border-[var(--pt-border)] bg-[var(--pt-surface)] px-3.5 py-3.5 shadow-sm sm:p-4"
      style={{ borderRadius: 'var(--pt-radius-card)' }}
    >
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
        <ToolField label={copy.modeLabel} className="md:col-span-2">
          <ToolSelect
            size="sm"
            value={forceTranscode ? 'transcode' : 'smart'}
            disabled={job.running}
            onChange={(e) => setForceTranscode(e.target.value === 'transcode')}
          >
            <option value="smart">{copy.modeSmart}</option>
            <option value="transcode">{copy.modeTranscode}</option>
          </ToolSelect>
        </ToolField>

        <ToolField
          label={copy.qualityLabel}
          hint={!needsTranscode ? copy.qualityRemuxHint : undefined}
        >
          <ToolSelect
            size="sm"
            value={quality}
            disabled={job.running}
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
            size="sm"
            value={String(fps)}
            disabled={job.running}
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

      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--pt-border-subtle)] pt-3">
        <VideoEngineSelector
          value={job.engineMode}
          onChange={job.setEngineMode}
          disabled={job.running}
        />

        <label className="flex cursor-pointer items-center gap-2 pt-mono text-xs text-[var(--pt-ink)] select-none">
          <input
            type="checkbox"
            checked={mute}
            disabled={job.running}
            onChange={(e) => setMute(e.target.checked)}
            className="h-4 w-4 accent-[var(--pt-accent)]"
          />
          <span>{copy.muteAudio}</span>
        </label>
      </div>
    </div>
  )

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
        if (dragDepthRef.current === 0) {
          setDraggingFile(false)
        }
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
      {/* Hidden Video File Input (always reset after select) */}
      <input
        ref={fileInputRef}
        type="file"
        accept="video/*,.mkv,.mov,.avi,.flv,.webm,.mp4,.m4v,.wmv,.ogv,.3gp,.ts"
        className="hidden"
        onChange={(e) => {
          const list = e.target.files
          if (list && list.length > 0) {
            acceptIncomingFiles(Array.from(list))
          }
          e.target.value = ''
        }}
      />

      {/* Full-Stage Drag Overlay */}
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

      {/* Global File / Conversion Error Banner */}
      {(fileError || job.error) && (
        <div
          role="alert"
          className="mx-auto flex max-w-3xl items-start gap-2 border border-[var(--pt-danger)] bg-[var(--pt-surface-elevated)] px-3.5 py-2.5 text-xs text-[var(--pt-danger)]"
          style={{ borderRadius: 'var(--pt-radius-input)' }}
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{fileError ?? job.error}</span>
        </div>
      )}

      {/* ==================== STATE 1: SIGNAL TRANSCODER DECK ==================== */}
      {!video ? (
        <div className="relative overflow-x-clip py-2 sm:py-4 lg:my-auto">
          <div className="relative mx-auto max-w-[1160px]">
            {/* ---- DESKTOP TOP TELEMETRY RAIL ---- */}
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

            {/* ---- DESKTOP HERO: Tactile Dual-Card Hardware Deck ---- */}
            <div className="hidden items-stretch gap-5 lg:grid lg:grid-cols-[minmax(0,1.06fr)_184px_minmax(0,1fr)]">
              {/* Left Card: Interactive Cinema Monitor / Input Bay */}
              <div
                className="flex -rotate-[0.75deg] flex-col border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 shadow-[0_24px_48px_rgba(0,0,0,0.12)] transition-transform duration-200 hover:rotate-0"
                style={{ borderRadius: 'var(--pt-radius-card)' }}
              >
                <div className="mb-3 flex items-center justify-between gap-2">
                  <span className="pt-label">IN · {copy.demoSourceLabel}</span>
                  <div
                    className="inline-flex items-center gap-0.5 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-0.5"
                    style={{ borderRadius: 'var(--pt-radius-pill)' }}
                  >
                    {DEMO_SOURCES.map((item, idx) => {
                      const active = demoSourceIdx === idx
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setDemoSourceIdx(idx)}
                          className={cn(
                            'cursor-pointer px-2.5 py-0.5 pt-mono text-[10px] font-bold transition-colors',
                            active
                              ? 'bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)] shadow-xs'
                              : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                          )}
                          style={{ borderRadius: 'var(--pt-radius-pill)' }}
                        >
                          {item.ext}
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Clickable Dark Cinema Viewfinder Monitor */}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="group/screen relative flex min-h-[264px] flex-1 cursor-pointer flex-col justify-between overflow-hidden border border-[var(--pt-border-strong)]/40 bg-[var(--pt-surface-dark)] p-5 text-left text-[var(--pt-surface-dark-ink)] transition-colors hover:border-[var(--pt-accent)]"
                  style={{ borderRadius: 'calc(var(--pt-radius-card) * 0.72)' }}
                >
                  {/* 4 Precision Viewfinder Corner Brackets */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 border-t-2 border-l-2 border-white/25 transition-colors group-hover/screen:border-[var(--pt-accent)]"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-2.5 right-2.5 h-3.5 w-3.5 border-t-2 border-r-2 border-white/25 transition-colors group-hover/screen:border-[var(--pt-accent)]"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute bottom-2.5 left-2.5 h-3.5 w-3.5 border-b-2 border-l-2 border-white/25 transition-colors group-hover/screen:border-[var(--pt-accent)]"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute right-2.5 bottom-2.5 h-3.5 w-3.5 border-r-2 border-b-2 border-white/25 transition-colors group-hover/screen:border-[var(--pt-accent)]"
                  />

                  {/* Top HUD Readout */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 pt-mono text-[11px] font-bold tracking-wider text-[var(--pt-surface-dark-ink)]">
                      <span className="inline-block h-1.5 w-1.5 rounded-full bg-[var(--pt-accent)]" />
                      <span>.{activeDemo.ext}</span>
                      <span className="text-[var(--pt-surface-dark-muted)]">·</span>
                      <span className="font-normal text-[var(--pt-surface-dark-muted)]">
                        {activeDemo.meta}
                      </span>
                    </span>
                    <span className="pt-mono text-[11px] tabular-nums text-[var(--pt-surface-dark-muted)]">
                      {activeDemo.sizeText}
                    </span>
                  </div>

                  {/* Center Cinema Stamp + Interactive Drop Prompt */}
                  <div className="my-4 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <div className="pt-mono text-3xl font-black tracking-tighter text-[var(--pt-surface-dark-ink)] xl:text-4xl">
                        .{activeDemo.ext}
                      </div>
                      <div className="mt-1 truncate pt-mono text-xs text-[var(--pt-surface-dark-muted)]">
                        {activeDemo.filename}
                      </div>
                    </div>

                    <div
                      className="flex shrink-0 items-center gap-2 border border-white/15 bg-white/8 px-3 py-2 pt-mono text-[11px] font-bold tracking-wider text-[var(--pt-surface-dark-ink)] transition-all group-hover/screen:border-[var(--pt-accent)] group-hover/screen:bg-[var(--pt-accent)] group-hover/screen:text-[var(--pt-accent-ink)]"
                      style={{ borderRadius: 'var(--pt-radius-pill)' }}
                    >
                      <Upload className="h-3.5 w-3.5" />
                      <span>{copy.deckDropPrompt}</span>
                    </div>
                  </div>

                  {/* Bottom Precision Timeline Tick Ruler + Timecode */}
                  <div className="space-y-2">
                    <div className="relative h-4 w-full overflow-hidden rounded-sm bg-white/6">
                      <div
                        aria-hidden="true"
                        className="absolute inset-0"
                        style={{
                          backgroundImage:
                            'repeating-linear-gradient(90deg, rgba(255,255,255,0.2) 0px, rgba(255,255,255,0.2) 1px, transparent 1px, transparent 9px)',
                        }}
                      />
                      <div
                        className="h-full bg-[var(--pt-accent)]/30 transition-all duration-300"
                        style={{ width: `${activeDemo.playheadPct}%` }}
                      />
                      <div
                        className="absolute inset-y-0 w-[2px] bg-[var(--pt-accent)] transition-all duration-300"
                        style={{ left: `${activeDemo.playheadPct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between pt-mono text-[10px] tabular-nums text-[var(--pt-surface-dark-muted)]">
                      <span>TC {activeDemo.timecode}</span>
                      <span>{activeDemo.durationTc}</span>
                    </div>
                  </div>
                </button>

                {/* Accepted Formats Strip */}
                <div className="mt-3 flex items-center justify-between gap-2 px-1 pt-mono text-[10px] tracking-wider text-[var(--pt-ink-muted)] uppercase">
                  <span>MP4 · MOV · MKV · WEBM · AVI · FLV · TS</span>
                  <Film className="h-3.5 w-3.5 shrink-0 opacity-70" />
                </div>
              </div>

              {/* Center Precision Signal Bus */}
              <div className="flex flex-col items-center justify-center gap-3 text-center">
                <div
                  className="border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-2.5 py-0.5 pt-mono text-[10px] font-bold tracking-widest text-[var(--pt-ink-muted)] uppercase"
                  style={{ borderRadius: 'var(--pt-radius-pill)' }}
                >
                  {activeDemo.ext} → {targetMeta.short}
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
                  <Zap className="h-3 w-3 text-[var(--pt-accent)]" />
                  <span>{demoNeedsFfmpeg ? copy.demoFfmpegPill : copy.demoFastPill}</span>
                </div>

                <p className="min-h-[2.6em] px-1 text-[11px] leading-snug text-[var(--pt-ink-muted)]">
                  {demoNeedsFfmpeg ? copy.demoFfmpegSpeed : copy.demoFastSpeed}
                </p>
              </div>

              {/* Right Card: Tactile Target Format Cartridge */}
              <div
                className="flex rotate-[0.75deg] flex-col justify-between border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 shadow-[0_24px_48px_rgba(0,0,0,0.12)] transition-transform duration-200 hover:rotate-0"
                style={{ borderRadius: 'var(--pt-radius-card)' }}
              >
                <div>
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <span className="pt-label">OUT · {copy.demoTargetLabel}</span>
                    <span className="pt-mono text-[11px] font-bold text-[var(--pt-accent)]">
                      {targetMeta.codec}
                    </span>
                  </div>

                  {/* Big Mechanical 2×2 Target Format Keycaps */}
                  <div
                    role="radiogroup"
                    aria-label={copy.formatLabel}
                    className="grid grid-cols-2 gap-2.5"
                  >
                    {CONTAINER_ORDER.map((key) => {
                      const active = format === key
                      const meta = FORMAT_SHORT[key]
                      return (
                        <button
                          key={key}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => setFormat(key)}
                          className={cn(
                            'relative flex cursor-pointer flex-col items-start justify-between border px-3.5 py-3.5 text-left transition-all',
                            active
                              ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] shadow-sm'
                              : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)] hover:border-[var(--pt-accent)]',
                          )}
                          style={{ borderRadius: 'var(--pt-radius-input)' }}
                        >
                          <div className="flex w-full items-center justify-between gap-2">
                            <span className="pt-mono text-base font-black tracking-tight">
                              {meta.short}
                            </span>
                            <span
                              className={cn(
                                'h-2 w-2 rounded-full',
                                active ? 'bg-[var(--pt-accent-ink)]' : 'bg-[var(--pt-border)]',
                              )}
                            />
                          </div>
                          <span
                            className={cn(
                              'mt-1 pt-mono text-[10px]',
                              active ? 'opacity-90' : 'text-[var(--pt-ink-muted)]',
                            )}
                          >
                            {meta.codec}
                          </span>
                        </button>
                      )
                    })}
                  </div>

                  <p className="mt-3 min-h-[2.4em] px-0.5 text-xs leading-relaxed text-[var(--pt-ink-muted)]">
                    {getFormatDescription(format, copy)}
                  </p>
                </div>

                {/* Tactile Hardware Micro-Switches (Quality + Mute) & Output Readout */}
                <div className="mt-3 space-y-2.5 border-t border-[var(--pt-border-subtle)] pt-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="pt-mono text-[10px] font-bold tracking-wider text-[var(--pt-ink-muted)] uppercase">
                        {copy.deckQualityShort}
                      </span>
                      <div
                        className="inline-flex items-center gap-0.5 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-0.5"
                        style={{ borderRadius: 'var(--pt-radius-pill)' }}
                      >
                        {DECK_QUALITY_KEYS.map((item) => {
                          const active = quality === item.value
                          return (
                            <button
                              key={item.value}
                              type="button"
                              aria-pressed={active}
                              onClick={() => setQuality(item.value)}
                              className={cn(
                                'cursor-pointer px-2 py-0.5 pt-mono text-[10px] font-bold transition-colors',
                                active
                                  ? 'bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)] shadow-xs'
                                  : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                              )}
                              style={{ borderRadius: 'var(--pt-radius-pill)' }}
                            >
                              {item.code}
                            </button>
                          )
                        })}
                      </div>
                    </div>

                    <button
                      type="button"
                      aria-pressed={mute}
                      onClick={() => setMute((v) => !v)}
                      className={cn(
                        'inline-flex cursor-pointer items-center gap-1 border px-2.5 py-1 pt-mono text-[10px] font-bold transition-colors',
                        mute
                          ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-accent)]'
                          : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-muted)] hover:border-[var(--pt-border)] hover:text-[var(--pt-ink)]',
                      )}
                      style={{ borderRadius: 'var(--pt-radius-pill)' }}
                    >
                      <VolumeX className="h-3 w-3" />
                      <span>{copy.deckMuteShort}</span>
                    </button>
                  </div>

                  <div
                    className="flex items-center justify-between gap-2 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-3 py-2"
                    style={{ borderRadius: 'var(--pt-radius-input)' }}
                  >
                    <span className="truncate pt-mono text-[11px] font-semibold text-[var(--pt-ink)]">
                      {demoOutputName}
                    </span>
                    <span className="shrink-0 pt-mono text-[10px] font-bold tracking-wider text-[var(--pt-ink-muted)] uppercase">
                      {mute ? `${targetMeta.short} · ${copy.deckMuteShort}` : targetMeta.codec}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* ---- MOBILE HERO: Single Compact Flow Card Above-the-Fold ---- */}
            <div
              className="border border-[var(--pt-border)] bg-[var(--pt-surface)] p-3.5 shadow-[0_16px_40px_rgba(0,0,0,0.09)] lg:hidden"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div
                className="flex items-center justify-between gap-2 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-dark)] px-3.5 py-3 text-[var(--pt-surface-dark-ink)]"
                style={{ borderRadius: 'calc(var(--pt-radius-card) * 0.72)' }}
              >
                <div className="flex items-center gap-2">
                  <Film className="h-4 w-4 text-[var(--pt-surface-dark-muted)]" />
                  <span className="pt-mono text-xs font-bold tracking-wide">
                    MOV · MKV · AVI
                  </span>
                </div>

                <div className="flex items-center gap-1.5 text-[var(--pt-accent)]">
                  <Zap className="h-3.5 w-3.5" />
                  <ArrowRight className="h-3.5 w-3.5" />
                </div>

                <span
                  className="bg-[var(--pt-accent)] px-2.5 py-0.5 pt-mono text-xs font-extrabold text-[var(--pt-accent-ink)]"
                  style={{ borderRadius: 'var(--pt-radius-pill)' }}
                >
                  {targetMeta.short}
                </span>
              </div>

              <div className="mt-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="pt-label">{copy.demoTargetLabel}</span>
                  <span className="pt-mono text-[11px] text-[var(--pt-ink-muted)]">
                    {targetMeta.codec}
                  </span>
                </div>
                {formatButtons}
              </div>

              <p className="mt-2.5 text-xs text-[var(--pt-ink-muted)]">
                {getFormatDescription(format, copy)}
              </p>
            </div>

            {/* ---- PRIMARY LAUNCH CTA (Centered on Desktop, Full-Width on Mobile) ---- */}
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
        /* ==================== STATE 2: WORKING PIPELINE ==================== */
        <div className="mx-auto max-w-6xl space-y-3.5">
          {/* Compact Single-Row Top Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-2">
              <ToolButton
                variant="secondary"
                size="sm"
                className="shrink-0"
                disabled={job.running}
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="h-3.5 w-3.5" />
                <span>{copy.replaceVideo}</span>
              </ToolButton>

              <ToolButton
                variant="ghost"
                size="sm"
                className="shrink-0"
                onClick={handleClear}
                aria-label={copy.clearAll}
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{copy.clearAll}</span>
              </ToolButton>

              <div className="flex min-w-0 items-center gap-1.5 pt-mono text-[11px] text-[var(--pt-ink-muted)]">
                <span
                  title={video.name}
                  className="max-w-[140px] truncate font-semibold text-[var(--pt-ink)] sm:max-w-[240px]"
                >
                  {video.name}
                </span>
                {video.width > 0 && (
                  <span className="hidden shrink-0 sm:inline">
                    · {video.width}×{video.height}
                  </span>
                )}
                {video.duration > 0 && (
                  <span className="hidden shrink-0 md:inline">
                    · {formatDuration(video.duration)}
                  </span>
                )}
                <span className="shrink-0">· {formatBytes(video.size)}</span>
              </div>
            </div>

            {/* Active Output Delta / Fallback Pill on Top Strip */}
            {job.result && sizeDelta && (
              <div className="hidden shrink-0 items-center gap-1.5 sm:flex">
                <EngineResultBadge
                  engine={job.result.engine}
                  elapsedMs={job.result.elapsedMs}
                />
                <span
                  className={cn(
                    'px-2 py-0.5 pt-mono text-[11px] font-bold',
                    sizeDelta.savedPercent >= 0
                      ? 'bg-[var(--pt-success)]/15 text-[var(--pt-success)]'
                      : 'bg-[var(--pt-accent-soft)] text-[var(--pt-accent)]',
                  )}
                  style={{ borderRadius: 'var(--pt-radius-pill)' }}
                >
                  {sizeDelta.savedPercent >= 0
                    ? copy.savedBadge(sizeDelta.savedPercent.toFixed(1))
                    : copy.largerBadge(Math.abs(sizeDelta.savedPercent).toFixed(1))}
                </span>
              </div>
            )}
          </div>

          {/* ==================== DESKTOP: DUAL-CARD PIPELINE (lg+) ==================== */}
          <div className="hidden items-stretch gap-4 lg:grid lg:grid-cols-[minmax(0,1fr)_168px_minmax(0,1fr)]">
            {/* LEFT CARD: Source Video */}
            <div
              className="flex min-w-0 flex-col border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 shadow-[0_14px_36px_rgba(0,0,0,0.07)]"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="pt-label">{copy.sourceEyebrow}</span>
                  <span
                    className="border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-2 py-0.5 pt-mono text-[10px] font-bold text-[var(--pt-ink)]"
                    style={{ borderRadius: 'var(--pt-radius-pill)' }}
                  >
                    {sourceExt}
                  </span>
                </div>
                {!video.browserPlayable && (
                  <span
                    className="bg-[var(--pt-accent-soft)] px-2 py-0.5 pt-mono text-[10px] font-semibold text-[var(--pt-accent)]"
                    style={{ borderRadius: 'var(--pt-radius-pill)' }}
                  >
                    {copy.nonPlayableBadge}
                  </span>
                )}
              </div>

              <div className="flex flex-1 flex-col justify-center">
                {video.browserPlayable ? (
                  <div
                    className="overflow-hidden border border-[var(--pt-border-subtle)] bg-black"
                    style={{ borderRadius: 'calc(var(--pt-radius-card) * 0.7)' }}
                  >
                    <video
                      key={video.url}
                      src={video.url}
                      controls
                      playsInline
                      className="aspect-video max-h-[300px] w-full object-contain"
                    />
                  </div>
                ) : (
                  <div
                    className="flex aspect-video max-h-[300px] flex-col items-center justify-center gap-3 border border-dashed border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-6 text-center"
                    style={{ borderRadius: 'calc(var(--pt-radius-card) * 0.7)' }}
                  >
                    <div
                      className="flex h-12 w-12 items-center justify-center border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] pt-mono text-xs font-extrabold text-[var(--pt-accent)]"
                      style={{ borderRadius: 'var(--pt-radius-input)' }}
                    >
                      {sourceExt}
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs font-bold text-[var(--pt-ink)]">
                        {copy.nonPlayableTitle(sourceExt)}
                      </p>
                      <p className="max-w-xs text-[11px] leading-relaxed text-[var(--pt-ink-muted)]">
                        {copy.nonPlayableHint}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--pt-border-subtle)] pt-2.5 pt-mono text-[11px] text-[var(--pt-ink-muted)]">
                <span className="truncate">{video.name}</span>
                <span className="shrink-0 font-semibold text-[var(--pt-ink-soft)]">
                  {formatBytes(video.size)}
                </span>
              </div>
            </div>

            {/* CENTER BRIDGE: Strategy & Live Conversion Progress */}
            <div className="flex flex-col items-center justify-center gap-3 py-4 text-center">
              <div className="flex w-full items-center">
                <div
                  className={cn(
                    'h-0.5 flex-1 transition-colors',
                    job.running || isResultFresh
                      ? 'bg-[var(--pt-accent)]'
                      : 'bg-[var(--pt-border)]',
                  )}
                />
                <div
                  className={cn(
                    'flex h-12 w-12 shrink-0 items-center justify-center border transition-all',
                    job.running
                      ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-accent)]'
                      : isResultFresh
                        ? 'border-[var(--pt-success)] bg-[var(--pt-success)]/15 text-[var(--pt-success)]'
                        : 'border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)] shadow-sm',
                  )}
                  style={{ borderRadius: 'var(--pt-radius-pill)' }}
                >
                  {job.running ? (
                    <Loader2 className="h-5 w-5 animate-spin" />
                  ) : isResultFresh ? (
                    <CheckCircle2 className="h-5 w-5" />
                  ) : (
                    <ArrowRight className="h-5 w-5" />
                  )}
                </div>
                <div
                  className={cn(
                    'h-0.5 flex-1 transition-colors',
                    isResultFresh ? 'bg-[var(--pt-success)]' : 'bg-[var(--pt-border)]',
                  )}
                />
              </div>

              {job.running ? (
                <div className="w-full space-y-2 px-1">
                  <div className="pt-mono text-lg font-extrabold tabular-nums text-[var(--pt-accent)]">
                    {pct}%
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--pt-surface-alt)]">
                    <div
                      className="h-full rounded-full bg-[var(--pt-accent)] transition-[width] duration-150"
                      style={{ width: `${Math.max(5, pct)}%` }}
                    />
                  </div>
                  <p className="text-[11px] leading-snug text-[var(--pt-ink-soft)]">
                    {stageText}
                  </p>
                  <ToolButton
                    variant="ghost"
                    size="sm"
                    onClick={job.cancel}
                    className="w-full"
                  >
                    <X className="h-3 w-3" />
                    <span>{copy.cancelBtn}</span>
                  </ToolButton>
                </div>
              ) : (
                <div className="space-y-2">
                  <div
                    className="inline-flex items-center gap-1 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-2.5 py-1 pt-mono text-[11px] font-bold text-[var(--pt-ink)]"
                    style={{ borderRadius: 'var(--pt-radius-pill)' }}
                  >
                    <Zap className="h-3 w-3 text-[var(--pt-accent)]" />
                    <span>
                      {needsTranscode ? copy.strategyTranscode : copy.strategyRemux}
                    </span>
                  </div>

                  {(mute || fps > 0) && (
                    <div className="flex flex-wrap items-center justify-center gap-1">
                      {fps > 0 && (
                        <span
                          className="bg-[var(--pt-surface-alt)] px-2 py-0.5 pt-mono text-[10px] font-semibold text-[var(--pt-ink-soft)]"
                          style={{ borderRadius: 'var(--pt-radius-pill)' }}
                        >
                          {copy.fpsTag(fps)}
                        </span>
                      )}
                      {mute && (
                        <span
                          className="inline-flex items-center gap-1 bg-[var(--pt-surface-alt)] px-2 py-0.5 pt-mono text-[10px] font-semibold text-[var(--pt-ink-soft)]"
                          style={{ borderRadius: 'var(--pt-radius-pill)' }}
                        >
                          <VolumeX className="h-2.5 w-2.5" />
                          <span>{copy.mutedTag}</span>
                        </span>
                      )}
                    </div>
                  )}

                  <p className="px-1 text-[11px] leading-snug text-[var(--pt-ink-muted)]">
                    {needsTranscode
                      ? copy.strategyTranscodeHint
                      : copy.strategyRemuxHint}
                  </p>
                </div>
              )}
            </div>

            {/* RIGHT CARD: Target Selection & Converted Output */}
            <div
              className="flex min-w-0 flex-col border border-[var(--pt-border)] bg-[var(--pt-surface)] p-4 shadow-[0_14px_36px_rgba(0,0,0,0.07)]"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="mb-3 flex items-center justify-between gap-2">
                <span className="pt-label">
                  {isResultFresh ? copy.outputReadyEyebrow : copy.targetEyebrow}
                </span>
                <span className="pt-mono text-[11px] font-semibold text-[var(--pt-accent)]">
                  {targetMeta.short} · {targetMeta.codec}
                </span>
              </div>

              {/* Target Container Segmented Selector */}
              {formatButtons}

              {/* Right Card Body: Output Player OR Target Ready Summary */}
              <div className="mt-3 flex flex-1 flex-col justify-center">
                {job.result ? (
                  <div className="space-y-2.5">
                    {isResultStale && (
                      <div
                        className="flex items-center gap-2 border border-[var(--pt-accent)]/40 bg-[var(--pt-accent-soft)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--pt-ink)]"
                        style={{ borderRadius: 'var(--pt-radius-input)' }}
                      >
                        <RefreshCw className="h-3 w-3 shrink-0 text-[var(--pt-accent)]" />
                        <span>{copy.staleNotice}</span>
                      </div>
                    )}

                    <div
                      className="overflow-hidden border border-[var(--pt-border-subtle)] bg-black"
                      style={{ borderRadius: 'calc(var(--pt-radius-card) * 0.7)' }}
                    >
                      <video
                        key={job.result.url}
                        src={job.result.url}
                        controls
                        playsInline
                        className="aspect-video max-h-[225px] w-full object-contain"
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-mono text-[11px] text-[var(--pt-ink-muted)]">
                      <span className="truncate font-semibold text-[var(--pt-ink)]">
                        {job.result.filename}
                      </span>
                      <span className="shrink-0">
                        {formatBytes(video.size)} →{' '}
                        <strong className="text-[var(--pt-ink)]">
                          {formatBytes(job.result.size)}
                        </strong>
                      </span>
                    </div>
                  </div>
                ) : (
                  <div
                    className="flex flex-1 flex-col items-center justify-center gap-2.5 border border-dashed border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-5 py-7 text-center"
                    style={{ borderRadius: 'calc(var(--pt-radius-card) * 0.7)' }}
                  >
                    <div
                      className="flex h-11 w-11 items-center justify-center bg-[var(--pt-accent-soft)] text-[var(--pt-accent)]"
                      style={{ borderRadius: 'var(--pt-radius-pill)' }}
                    >
                      {job.running ? (
                        <Loader2 className="h-5 w-5 animate-spin" />
                      ) : (
                        <Play className="h-5 w-5" />
                      )}
                    </div>
                    <p className="pt-mono text-xs font-bold text-[var(--pt-ink)]">
                      {job.running
                        ? copy.convertingTitle
                        : `${sourceExt} → ${targetMeta.short}`}
                    </p>
                    <p className="max-w-xs text-xs leading-relaxed text-[var(--pt-ink-muted)]">
                      {job.running && job.progress?.detail
                        ? job.progress.detail
                        : getFormatDescription(format, copy)}
                    </p>
                  </div>
                )}
              </div>

              {/* Right Card Footer Actions */}
              <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-[var(--pt-border-subtle)] pt-3">
                <ToolButton
                  variant={advancedOpen ? 'secondary' : 'ghost'}
                  size="sm"
                  onClick={() => setAdvancedOpen((v) => !v)}
                  aria-expanded={advancedOpen}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  <span>{copy.moreOptions}</span>
                  {hasAdvancedActive && (
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--pt-accent)]" />
                  )}
                </ToolButton>

                <div className="flex items-center gap-1.5">
                  {isResultFresh ? (
                    <>
                      <ToolButton
                        variant="ghost"
                        size="sm"
                        disabled={job.running}
                        onClick={() => void handleConvert()}
                        title={copy.reconvertBtn(targetMeta.short)}
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                      </ToolButton>
                      <ToolButton
                        variant="primary"
                        size="sm"
                        onClick={handleDownload}
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>{copy.downloadBtn(outputFormatLabel)}</span>
                      </ToolButton>
                    </>
                  ) : (
                    <>
                      {isResultStale && (
                        <ToolButton
                          variant="secondary"
                          size="sm"
                          onClick={handleDownload}
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>{copy.downloadPrevBtn}</span>
                        </ToolButton>
                      )}
                      <ToolButton
                        variant="primary"
                        size="sm"
                        disabled={job.running}
                        onClick={() => void handleConvert()}
                      >
                        {job.running ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <ArrowRight className="h-3.5 w-3.5" />
                        )}
                        <span>
                          {isResultStale
                            ? copy.reconvertBtn(targetMeta.short)
                            : copy.convertBtn(targetMeta.short)}
                        </span>
                      </ToolButton>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* ==================== MOBILE: SINGLE-STAGE THUMB-FRIENDLY FLOW (< lg) ==================== */}
          <div className="space-y-3 lg:hidden">
            {/* Single Media Stage (Switches cleanly between Original & Converted) */}
            <div
              className="border border-[var(--pt-border)] bg-[var(--pt-surface)] p-2.5 shadow-sm"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              {hasResult && (
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div
                    className="inline-flex items-center gap-0.5 bg-[var(--pt-surface-alt)] p-0.5"
                    style={{ borderRadius: 'var(--pt-radius-pill)' }}
                  >
                    <button
                      type="button"
                      onClick={() => setMobileView('source')}
                      className={cn(
                        'cursor-pointer px-2.5 py-1 pt-mono text-[11px] font-bold transition-colors',
                        mobileView === 'source'
                          ? 'bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)] shadow-xs'
                          : 'text-[var(--pt-ink-muted)]',
                      )}
                      style={{ borderRadius: 'var(--pt-radius-pill)' }}
                    >
                      {copy.tabSource} ({sourceExt})
                    </button>
                    <button
                      type="button"
                      onClick={() => setMobileView('output')}
                      className={cn(
                        'cursor-pointer px-2.5 py-1 pt-mono text-[11px] font-bold transition-colors',
                        mobileView === 'output'
                          ? 'bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                          : 'text-[var(--pt-ink-muted)]',
                      )}
                      style={{ borderRadius: 'var(--pt-radius-pill)' }}
                    >
                      {copy.tabOutput} ({outputFormatLabel})
                    </button>
                  </div>

                  {sizeDelta && (
                    <span
                      className={cn(
                        'px-2 py-0.5 pt-mono text-[11px] font-bold',
                        sizeDelta.savedPercent >= 0
                          ? 'bg-[var(--pt-success)]/15 text-[var(--pt-success)]'
                          : 'bg-[var(--pt-accent-soft)] text-[var(--pt-accent)]',
                      )}
                      style={{ borderRadius: 'var(--pt-radius-pill)' }}
                    >
                      {sizeDelta.savedPercent >= 0
                        ? copy.savedBadge(sizeDelta.savedPercent.toFixed(1))
                        : copy.largerBadge(Math.abs(sizeDelta.savedPercent).toFixed(1))}
                    </span>
                  )}
                </div>
              )}

              {mobileView === 'output' && job.result ? (
                <div className="space-y-2">
                  <div
                    className="overflow-hidden border border-[var(--pt-border-subtle)] bg-black"
                    style={{ borderRadius: 'calc(var(--pt-radius-card) * 0.7)' }}
                  >
                    <video
                      key={job.result.url}
                      src={job.result.url}
                      controls
                      playsInline
                      className="max-h-[210px] w-full object-contain"
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-1.5 px-0.5 pt-mono text-[11px] text-[var(--pt-ink-muted)]">
                    <span className="truncate font-semibold text-[var(--pt-ink)]">
                      {job.result.filename}
                    </span>
                    <span className="shrink-0">
                      {formatBytes(video.size)} → {formatBytes(job.result.size)}
                    </span>
                  </div>
                </div>
              ) : video.browserPlayable ? (
                <div
                  className="overflow-hidden border border-[var(--pt-border-subtle)] bg-black"
                  style={{ borderRadius: 'calc(var(--pt-radius-card) * 0.7)' }}
                >
                  <video
                    key={video.url}
                    src={video.url}
                    controls
                    playsInline
                    className="max-h-[210px] w-full object-contain"
                  />
                </div>
              ) : (
                <div
                  className="flex items-center gap-3 border border-dashed border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3.5 py-3"
                  style={{ borderRadius: 'calc(var(--pt-radius-card) * 0.7)' }}
                >
                  <div
                    className="flex h-10 w-10 shrink-0 items-center justify-center border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] pt-mono text-[11px] font-extrabold text-[var(--pt-accent)]"
                    style={{ borderRadius: 'var(--pt-radius-input)' }}
                  >
                    {sourceExt}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[var(--pt-ink)]">
                      {copy.nonPlayableTitle(sourceExt)}
                    </div>
                    <p className="text-[11px] leading-snug text-[var(--pt-ink-muted)]">
                      {copy.nonPlayableHint}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Mobile Thumb-Zone Action Card */}
            <div
              className="space-y-3 border border-[var(--pt-border)] bg-[var(--pt-surface)] p-3.5 shadow-sm"
              style={{ borderRadius: 'var(--pt-radius-card)' }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="pt-label">{copy.targetEyebrow}</span>
                <span className="inline-flex items-center gap-1 pt-mono text-[11px] font-semibold text-[var(--pt-ink-soft)]">
                  <Zap className="h-3 w-3 text-[var(--pt-accent)]" />
                  <span>
                    {needsTranscode ? copy.strategyTranscode : copy.strategyRemux}
                  </span>
                </span>
              </div>

              {formatButtons}

              {isResultStale && (
                <div
                  className="flex items-center gap-2 border border-[var(--pt-accent)]/40 bg-[var(--pt-accent-soft)] px-2.5 py-1.5 text-[11px] text-[var(--pt-ink)]"
                  style={{ borderRadius: 'var(--pt-radius-input)' }}
                >
                  <RefreshCw className="h-3 w-3 shrink-0 text-[var(--pt-accent)]" />
                  <span>{copy.staleNotice}</span>
                </div>
              )}

              {job.running && (
                <div
                  className="space-y-2 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-3"
                  style={{ borderRadius: 'var(--pt-radius-input)' }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--pt-ink)]">
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--pt-accent)]" />
                      <span>{stageText}</span>
                    </div>
                    <span className="pt-mono text-xs font-bold tabular-nums text-[var(--pt-accent)]">
                      {pct}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--pt-surface)]">
                    <div
                      className="h-full rounded-full bg-[var(--pt-accent)] transition-[width] duration-150"
                      style={{ width: `${Math.max(5, pct)}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Full-Width Primary Thumb CTA Row */}
              <div className="flex items-center gap-2">
                {job.running ? (
                  <ToolButton
                    variant="secondary"
                    className="w-full py-2.5"
                    onClick={job.cancel}
                  >
                    <X className="h-3.5 w-3.5" />
                    <span>{copy.cancelBtn}</span>
                  </ToolButton>
                ) : isResultFresh ? (
                  <>
                    <ToolButton
                      variant="primary"
                      className="flex-1 py-2.5"
                      onClick={handleDownload}
                    >
                      <Download className="h-4 w-4" />
                      <span>{copy.downloadBtn(outputFormatLabel)}</span>
                    </ToolButton>
                    <ToolButton
                      variant="secondary"
                      className="py-2.5"
                      onClick={() => void handleConvert()}
                      aria-label={copy.reconvertBtn(targetMeta.short)}
                    >
                      <RefreshCw className="h-4 w-4" />
                    </ToolButton>
                  </>
                ) : (
                  <>
                    <ToolButton
                      variant="primary"
                      className="flex-1 py-2.5"
                      onClick={() => void handleConvert()}
                    >
                      <ArrowRight className="h-4 w-4" />
                      <span>
                        {isResultStale
                          ? copy.reconvertBtn(targetMeta.short)
                          : copy.convertBtn(targetMeta.short)}
                      </span>
                    </ToolButton>
                    {isResultStale && (
                      <ToolButton
                        variant="secondary"
                        className="py-2.5"
                        onClick={handleDownload}
                        aria-label={copy.downloadPrevBtn}
                        title={copy.downloadPrevBtn}
                      >
                        <Download className="h-4 w-4" />
                      </ToolButton>
                    )}
                  </>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 pt-0.5">
                <ToolButton
                  variant={advancedOpen ? 'secondary' : 'ghost'}
                  size="sm"
                  onClick={() => setAdvancedOpen((v) => !v)}
                  aria-expanded={advancedOpen}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  <span>{copy.moreOptions}</span>
                  {hasAdvancedActive && (
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--pt-accent)]" />
                  )}
                </ToolButton>

                {job.result && (
                  <EngineResultBadge
                    engine={job.result.engine}
                    elapsedMs={job.result.elapsedMs}
                  />
                )}
              </div>
            </div>
          </div>

          {/* Expandable Advanced Drawer (Shared across Desktop & Mobile) */}
          {advancedDrawer}

          {/* Fallback Engine Notice (if FFmpeg fallback triggered) */}
          {!job.running && job.result?.fallbackReason && !job.error && (
            <div
              className="mx-auto max-w-5xl border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-3.5 py-2 pt-mono text-xs text-[var(--pt-ink-soft)]"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              {copy.fallbackHint(job.result.fallbackReason)}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
