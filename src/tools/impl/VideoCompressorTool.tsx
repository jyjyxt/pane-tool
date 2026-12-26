import {
  AlertTriangle,
  CheckCircle2,
  Info,
  RefreshCw,
  SlidersHorizontal,
  Zap,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
} from '#/components/ui/Primitives'
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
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
import {
  probeVideoFile,
  runVideoJob,
  useVideoJob,
} from '#/tools/video/videoPipeline'
import {
  computeTargetVideoBitrate,
  formatBitrate,
  formatBytes,
} from '#/tools/video/videoUtils'

type PlatformPresetId =
  | 'discord-8'
  | 'discord-10'
  | 'slack-15'
  | 'gmail-25'
  | 'nitro-50'

interface PlatformTargetPreset {
  id: PlatformPresetId
  capMb: number
  /** Safe target MB leaving headroom for MP4/WebM container & muxing overhead */
  safeTargetMb: number
  suggestedMaxHeight: number
  suggestedFps: number
  label: Record<LocaleId, string>
  sub: Record<LocaleId, string>
}

const MIN_VIDEO_BITRATE = 150_000
const MAX_VIDEO_BITRATE = 20_000_000
const LARGE_FILE_WARN_BYTES = 300 * 1024 * 1024
const MIN_TARGET_MB = 0.1
const MAX_TARGET_MB = 4096

const PLATFORM_PRESETS: readonly PlatformTargetPreset[] = [
  {
    id: 'discord-8',
    capMb: 8,
    safeTargetMb: 7.5,
    suggestedMaxHeight: 720,
    suggestedFps: 30,
    label: {
      en: 'Discord 8 MB',
      'zh-CN': 'Discord 8 MB',
      ja: 'Discord 8 MB',
    },
    sub: {
      en: '8mb.video local alt',
      'zh-CN': '经典 8MB 上限',
      ja: '8mb.video 代替',
    },
  },
  {
    id: 'discord-10',
    capMb: 10,
    safeTargetMb: 9.4,
    suggestedMaxHeight: 720,
    suggestedFps: 30,
    label: {
      en: 'Discord 10 MB',
      'zh-CN': 'Discord 10 MB',
      ja: 'Discord 10 MB',
    },
    sub: {
      en: 'Free tier limit',
      'zh-CN': 'Discord 免费上限',
      ja: '無料枠上限',
    },
  },
  {
    id: 'slack-15',
    capMb: 15,
    safeTargetMb: 14.2,
    suggestedMaxHeight: 720,
    suggestedFps: 30,
    label: {
      en: 'Slack / Chat 15 MB',
      'zh-CN': 'Slack / 聊天 15 MB',
      ja: 'Slack / 共有 15 MB',
    },
    sub: {
      en: 'Crisp clip sharing',
      'zh-CN': '团队录屏速传',
      ja: '画面録画共有向け',
    },
  },
  {
    id: 'gmail-25',
    capMb: 25,
    safeTargetMb: 23.8,
    suggestedMaxHeight: 1080,
    suggestedFps: 0,
    label: {
      en: 'Gmail 25 MB',
      'zh-CN': 'Gmail / 邮件 25 MB',
      ja: 'Gmail 添付 25 MB',
    },
    sub: {
      en: 'Email attachment cap',
      'zh-CN': '邮件附件安全上限',
      ja: 'メール添付上限',
    },
  },
  {
    id: 'nitro-50',
    capMb: 50,
    safeTargetMb: 48,
    suggestedMaxHeight: 1080,
    suggestedFps: 0,
    label: {
      en: 'Discord Nitro 50 MB',
      'zh-CN': 'Discord Nitro 50 MB',
      ja: 'Discord Nitro 50 MB',
    },
    sub: {
      en: 'High-bitrate HD',
      'zh-CN': '高清大附件',
      ja: '高画質 HD',
    },
  },
]

interface CompressorCopy {
  quickPresetEyebrow: string
  quickPresetBadge: string
  quickPresetHint: (capMb: number, safeMb: number) => string
  quickPresetIdleHint: string
  customQualityBtn: string
  eyebrow: string
  title: string
  compressBtn: string
  formatLabel: string
  formatMp4: string
  formatWebm: string
  presetLabel: string
  targetMbLabel: string
  targetMbHint: string
  targetMbPlaceholder: string
  clear: string
  maxHeightLabel: string
  keepOriginal: string
  res1080: string
  res720: string
  res480: string
  res360: string
  fpsLabel: string
  fps30: string
  fps24: string
  fps15: string
  muteAudio: string
  sourceSize: string
  sourceBitrate: string
  targetBitrate: string
  cappedBelowSource: string
  presetBalanced: string
  presetCompact: string
  presetTiny: string
  presetHigh: string
  autoPreset: string
  alreadyUnderPlatformCap: (size: string, platformLabel: string) => string
  alreadyUnderCap: (size: string, capMb: number) => string
  largeFileWarning: (size: string) => string
  safariWebmHint: string
  durationUnavailableWarning: string
  belowMinTargetWarning: (targetMb: string, minMb: string) => string
  muteAudioQuickBtn: string
  tightBitrateHint: string
  applyCompactCapBtn: string
  fitSuccess: (outSize: string, capMb: number) => string
  fitOvershoot: (outSize: string, capMb: number) => string
  retrySmallerBtn: string
  tightenFloorHint: string
  largerThanOriginalWarning: (outSize: string, origSize: string) => string
  tryStrongerBtn: string
  strongerFloorHint: string
}

const COMPRESSOR_COPY: Record<LocaleId, CompressorCopy> = {
  en: {
    quickPresetEyebrow: '1-Click Platform Size Limits (100% Local — Zero Upload)',
    quickPresetBadge: '8mb.video Offline Alternative',
    quickPresetHint: (cap, safe) =>
      `Targeting ${safe} MB to stay safely under the ${cap} MB hard upload cap after container overhead.`,
    quickPresetIdleHint:
      'Pick a platform preset below or drop a video to auto-calculate bitrate from duration.',
    customQualityBtn: 'Free Quality Mode',
    eyebrow: 'Compression',
    title: 'Video Size & Bitrate Compressor',
    compressBtn: 'Compress Video',
    formatLabel: 'Output Format',
    formatMp4: 'MP4 (H.264 — Universal)',
    formatWebm: 'WebM (VP9 — Compact Web)',
    presetLabel: 'Compression Level',
    targetMbLabel: 'Target File Size (MB, optional)',
    targetMbHint: 'Auto-calculates bitrate',
    targetMbPlaceholder: 'e.g. 9.4',
    clear: 'Clear',
    maxHeightLabel: 'Max Resolution Cap',
    keepOriginal: 'Keep Original',
    res1080: '1080p (Full HD)',
    res720: '720p (HD)',
    res480: '480p (SD)',
    res360: '360p (Compact)',
    fpsLabel: 'Max Frame Rate',
    fps30: '30 FPS',
    fps24: '24 FPS',
    fps15: '15 FPS (Screen / Slides)',
    muteAudio: 'Strip audio to save extra space',
    sourceSize: 'Original Size',
    sourceBitrate: 'Estimated Source Bitrate',
    targetBitrate: 'Target Video Bitrate',
    cappedBelowSource: 'Capped below source to prevent bloat',
    presetHigh: 'Light (High Quality)',
    presetBalanced: 'Balanced (Recommended)',
    presetCompact: 'Strong (Compact)',
    presetTiny: 'Maximum (Smallest)',
    autoPreset: 'Guided by preset',
    alreadyUnderPlatformCap: (sz, label) =>
      `Already fits ${label} (${sz}) — compressing will shrink it further without bloating.`,
    alreadyUnderCap: (sz, cap) =>
      `Source is already ${sz} (under ${cap} MB) — compressing will shrink it further without bloating.`,
    largeFileWarning: (sz) =>
      `Large file (${sz}): browser memory is limited during local transcoding. Capping resolution to 720p/480p or trimming first is recommended.`,
    safariWebmHint:
      'Safari note: WebM (VP9) falls back to slower WASM encoding and has limited inline playback on older iOS. MP4 (H.264) is recommended.',
    durationUnavailableWarning:
      'Duration could not be read from this container — Target MB bitrate cannot be pre-calculated, so Compression Level will be used instead.',
    belowMinTargetWarning: (target, minMb) =>
      `Target (${target} MB) is below the minimum feasible size (~${minMb} MB) at 150 kbps video + audio. Try muting audio, lowering resolution, or trimming first.`,
    muteAudioQuickBtn: 'Mute Audio',
    tightBitrateHint:
      'Long clip for this MB target: capping resolution to 480p and 24 FPS keeps text & motion sharper.',
    applyCompactCapBtn: 'Apply 480p · 24 FPS',
    fitSuccess: (sz, cap) =>
      `Ready to upload — output is ${sz}, safely under the ${cap} MB limit.`,
    fitOvershoot: (sz, cap) =>
      `Output (${sz}) landed over ${cap} MB due to encoder variance.`,
    retrySmallerBtn: 'Auto-Tighten & Re-compress',
    tightenFloorHint:
      'Already at minimum bitrate floor (150 kbps · 480p · 24 FPS). Mute audio or trim the clip to shrink further.',
    largerThanOriginalWarning: (outSz, origSz) =>
      `Compressed file (${outSz}) is not smaller than the original (${origSz}).`,
    tryStrongerBtn: 'Try Stronger Compression',
    strongerFloorHint:
      'Already at strongest compression settings — keep the original file or mute audio to save more space.',
  },
  'zh-CN': {
    quickPresetEyebrow: '一键平台体积预设（100% 本地压制 · 无需上传排队）',
    quickPresetBadge: '8mb.video 本地免上传平替',
    quickPresetHint: (cap, safe) =>
      `已预留封装开销，按 ${safe} MB 自动反算码率，确保成品稳压在 ${cap} MB 限制以内。`,
    quickPresetIdleHint:
      '先选一个平台体积上限，再拖入录屏或短片，系统将按视频时长自动反算最佳码率。',
    customQualityBtn: '自由画质档位',
    eyebrow: '体积压缩',
    title: '视频压缩与码率控制',
    compressBtn: '开始压缩',
    formatLabel: '输出格式',
    formatMp4: 'MP4（H.264 — 通用兼容）',
    formatWebm: 'WebM（VP9 — 网页轻量）',
    presetLabel: '压缩档位',
    targetMbLabel: '目标文件大小（MB，可选）',
    targetMbHint: '按时长自动反算码率',
    targetMbPlaceholder: '例如 9.4',
    clear: '清空',
    maxHeightLabel: '最大分辨率上限',
    keepOriginal: '保持原始分辨率',
    res1080: '1080p（全高清）',
    res720: '720p（高清）',
    res480: '480p（标清）',
    res360: '360p（极简）',
    fpsLabel: '帧率上限',
    fps30: '30 FPS（流畅）',
    fps24: '24 FPS（标准）',
    fps15: '15 FPS（录屏省流）',
    muteAudio: '去除音轨以进一步减小体积',
    sourceSize: '原始体积',
    sourceBitrate: '估算原始码率',
    targetBitrate: '目标视频码率',
    cappedBelowSource: '已限制低于原码率，防止反向膨胀',
    presetHigh: '轻度压缩（高画质）',
    presetBalanced: '均衡压缩（推荐）',
    presetCompact: '强力压缩（小体积）',
    presetTiny: '极限压缩（最小）',
    autoPreset: '由档位自动控制',
    alreadyUnderPlatformCap: (sz, label) =>
      `已满足 ${label} 上限（原片仅 ${sz}）—— 继续压缩将进一步瘦身，不会反向膨胀。`,
    alreadyUnderCap: (sz, cap) =>
      `原视频仅 ${sz}（已低于 ${cap} MB 上限）—— 继续压缩将进一步瘦身，不会反向膨胀。`,
    largeFileWarning: (sz) =>
      `文件较大（${sz}）：浏览器本地转码受内存上限约束，建议限制分辨率至 720p/480p 或先裁剪片段。`,
    safariWebmHint:
      'Safari 提示：WebM（VP9）会回退到较慢的 WASM 编码，且旧版 iOS 兼容性有限，建议优先使用 MP4（H.264）。',
    durationUnavailableWarning:
      '未能从此封装读取到时长，无法按目标 MB 预估码率；本次将按所选「压缩档位」进行压缩。',
    belowMinTargetWarning: (target, minMb) =>
      `目标体积（${target} MB）低于当前时长的可行下限（约 ${minMb} MB，按 150 kbps 视频 + 音轨估算）。建议静音、降低分辨率或先裁剪时长。`,
    muteAudioQuickBtn: '静音减体积',
    tightBitrateHint:
      '该视频时长相对目标体积较长：建议降至 480p · 24 FPS，比高分辨率低码率更清晰。',
    applyCompactCapBtn: '一键设 480p · 24 FPS',
    fitSuccess: (sz, cap) =>
      `达标可直接发送 — 成品体积 ${sz}，已稳控在 ${cap} MB 限制以内。`,
    fitOvershoot: (sz, cap) =>
      `成品（${sz}）因编码波动超出 ${cap} MB 上限。`,
    retrySmallerBtn: '一键收紧码率重新压制',
    tightenFloorHint:
      '已达最低码率下限（150 kbps · 480p · 24 FPS），如需继续缩小请勾选去除音轨或先裁剪片段。',
    largerThanOriginalWarning: (outSz, origSz) =>
      `压缩后体积（${outSz}）未小于原视频（${origSz}）。`,
    tryStrongerBtn: '尝试更强压缩',
    strongerFloorHint:
      '已达到最强压缩参数，建议直接保留原视频或去除音轨。',
  },
  ja: {
    quickPresetEyebrow: 'ワンクリック上限プリセット（100% ローカル・送信ゼロ）',
    quickPresetBadge: '8mb.video ローカル代替',
    quickPresetHint: (cap, safe) =>
      `コンテナ容量を考慮し ${safe} MB 目標でビットレートを自動逆算し、${cap} MB 未満へ収めます。`,
    quickPresetIdleHint:
      'プラットフォーム上限を選んで動画をドロップすると、再生時間から最適ビットレートを自動計算します。',
    customQualityBtn: '画質プリセットのみ',
    eyebrow: '動画圧縮',
    title: '動画サイズ・ビットレート圧縮',
    compressBtn: '圧縮を開始',
    formatLabel: '出力形式',
    formatMp4: 'MP4（H.264 — 汎用）',
    formatWebm: 'WebM（VP9 — Web 軽量）',
    presetLabel: '圧縮レベル',
    targetMbLabel: '目標ファイルサイズ（MB・任意）',
    targetMbHint: '再生時間から自動計算',
    targetMbPlaceholder: '例: 9.4',
    clear: 'クリア',
    maxHeightLabel: '最大解像度の上限',
    keepOriginal: '元の解像度を維持',
    res1080: '1080p（フル HD）',
    res720: '720p（HD）',
    res480: '480p（SD）',
    res360: '360p（コンパクト）',
    fpsLabel: '最大フレームレート',
    fps30: '30 FPS（滑らか）',
    fps24: '24 FPS（標準）',
    fps15: '15 FPS（画面録画向け）',
    muteAudio: '音声を削除してさらに軽量化',
    sourceSize: '元サイズ',
    sourceBitrate: '推定元ビットレート',
    targetBitrate: '目標動画ビットレート',
    cappedBelowSource: '膨張防止のため元ビットレート未満に制限',
    presetHigh: '軽度（高画質）',
    presetBalanced: 'バランス（推奨）',
    presetCompact: '強圧縮（軽量）',
    presetTiny: '最大圧縮（最小）',
    autoPreset: 'プリセット自動制御',
    alreadyUnderPlatformCap: (sz, label) =>
      `すでに ${label} の上限内（${sz}）です。圧縮するとサイズ膨張を防ぎつつさらに軽量化します。`,
    alreadyUnderCap: (sz, cap) =>
      `元動画はすでに ${sz}（${cap} MB 未満）です。圧縮すると膨張を防ぎつつさらに軽量化します。`,
    largeFileWarning: (sz) =>
      `大容量ファイル（${sz}）：ブラウザ内変換はメモリ上限の影響を受けやすいため、720p/480p 制限や事前のトリミングを推奨します。`,
    safariWebmHint:
      'Safari での注意：WebM（VP9）は低速な WASM 処理となり旧 iOS では再生制限があります。MP4（H.264）を推奨します。',
    durationUnavailableWarning:
      'このコンテナから再生時間を取得できなかったため、目標 MB からの自動算出を行わず「圧縮レベル」で処理します。',
    belowMinTargetWarning: (target, minMb) =>
      `目標（${target} MB）は最低可能サイズ（約 ${minMb} MB・動画 150 kbps＋音声）を下回っています。音声削除・解像度低下・トリミングをご検討ください。`,
    muteAudioQuickBtn: '音声を削除',
    tightBitrateHint:
      '長尺クリップのため、480p・24 FPS に落とすと低ビットレートでも画質崩れを抑えられます。',
    applyCompactCapBtn: '480p・24 FPS を適用',
    fitSuccess: (sz, cap) =>
      `アップロード可能 — 出力 ${sz} は ${cap} MB 上限内に収まりました。`,
    fitOvershoot: (sz, cap) =>
      `出力（${sz}）が ${cap} MB 上限を超えました。`,
    retrySmallerBtn: 'ビットレートを絞って再圧縮',
    tightenFloorHint:
      'すでに最低ビットレート下限（150 kbps・480p・24 FPS）です。さらに軽くするには音声削除やトリミングを行ってください。',
    largerThanOriginalWarning: (outSz, origSz) =>
      `圧縮後のサイズ（${outSz}）が元ファイル（${origSz}）より小さくなりませんでした。`,
    tryStrongerBtn: 'さらに強く圧縮',
    strongerFloorHint:
      'すでに最強圧縮設定です。元ファイルをそのまま使用するか音声を削除してください。',
  },
}

function parseTargetMb(raw: string): number | null {
  const trimmed = raw.trim()
  if (!trimmed) return null
  const val = Number(trimmed)
  if (!Number.isFinite(val) || val <= 0) return null
  return val
}

function chooseTargetAudioBitrate(
  targetMb: number,
  durationSec: number,
  mute: boolean,
): number {
  if (mute) return 0
  const rawTotalBps = (targetMb * 1024 * 1024 * 8) / durationSec
  if (rawTotalBps < 550_000) return 64_000
  if (targetMb >= 24) return 128_000
  return 96_000
}

function nextLowerQuality(q: VideoQualityPreset): VideoQualityPreset {
  switch (q) {
    case 'very-high':
      return 'high'
    case 'high':
      return 'medium'
    case 'medium':
      return 'low'
    case 'low':
    case 'very-low':
      return 'very-low'
  }
}

function nextLowerResolution(current: number): number {
  if (current === 0 || current > 720) return 720
  if (current > 480) return 480
  return 360
}

function nextLowerFps(current: number): number {
  if (current === 0 || current > 30) return 30
  if (current > 24) return 24
  return 15
}

function detectSafari(): boolean {
  if (typeof navigator === 'undefined') return false
  const ua = navigator.userAgent
  return (
    /Safari/i.test(ua) &&
    !/Chrome|Chromium|CriOS|Edg|OPR|Firefox|FxiOS/i.test(ua)
  )
}

export function VideoCompressorTool() {
  const { locale } = useI18n()
  const copy = useLocalizedCopy(COMPRESSOR_COPY)
  const job = useVideoJob()
  const { video, handleFile, clear } = useLoadedVideo(() => job.clearResult())

  const [activePresetId, setActivePresetId] = useState<PlatformPresetId | null>(
    'discord-10',
  )
  const [format, setFormat] = useState<VideoContainerFormat>('mp4')
  const [preset, setPreset] = useState<VideoQualityPreset>('low')
  const [targetMb, setTargetMb] = useState('9.4')
  const [customHardCapMb, setCustomHardCapMb] = useState<number | null>(null)
  const [maxHeight, setMaxHeight] = useState(720)
  const [fps, setFps] = useState(30)
  const [mute, setMute] = useState(false)

  const [probedMeta, setProbedMeta] = useState<{
    duration: number
    width: number
    height: number
  } | null>(null)
  const [probeDone, setProbeDone] = useState(false)
  const probeRunIdRef = useRef(0)

  const isSafari = useMemo(() => detectSafari(), [])

  // Fallback metadata probe when <video> cannot decode container (e.g. MKV/AVI/HEVC)
  useEffect(() => {
    const runId = ++probeRunIdRef.current
    setProbedMeta(null)

    if (!video) {
      setProbeDone(false)
      return
    }

    if (video.duration > 0 && video.width > 0 && video.height > 0) {
      setProbeDone(true)
      return
    }

    setProbeDone(false)
    void probeVideoFile(video.file, video)
      .then((info) => {
        if (probeRunIdRef.current !== runId) return
        const track = info.videoTracks[0]
        setProbedMeta({
          duration:
            Number.isFinite(info.duration) && info.duration > 0
              ? info.duration
              : 0,
          width: track && track.width > 0 ? track.width : 0,
          height: track && track.height > 0 ? track.height : 0,
        })
        setProbeDone(true)
      })
      .catch(() => {
        if (probeRunIdRef.current !== runId) return
        setProbeDone(true)
      })
  }, [video])

  const effectiveDuration = useMemo(() => {
    if (!video) return 0
    if (video.duration > 0) return video.duration
    return probedMeta?.duration ?? 0
  }, [video, probedMeta])

  const effectiveWidth = useMemo(() => {
    if (!video) return 0
    if (video.width > 0) return video.width
    return probedMeta?.width ?? 0
  }, [video, probedMeta])

  const effectiveHeight = useMemo(() => {
    if (!video) return 0
    if (video.height > 0) return video.height
    return probedMeta?.height ?? 0
  }, [video, probedMeta])

  const displayVideo = useMemo(() => {
    if (!video) return null
    if (
      effectiveDuration === video.duration &&
      effectiveWidth === video.width &&
      effectiveHeight === video.height
    ) {
      return video
    }
    return {
      ...video,
      duration: effectiveDuration,
      width: effectiveWidth,
      height: effectiveHeight,
    }
  }, [video, effectiveDuration, effectiveWidth, effectiveHeight])

  const clearStaleResult = () => {
    if (job.result || job.error) {
      job.clearResult()
    }
  }

  const activePlatformPreset = useMemo(
    () => PLATFORM_PRESETS.find((p) => p.id === activePresetId) ?? null,
    [activePresetId],
  )

  const applyPlatformPreset = (p: PlatformTargetPreset) => {
    setActivePresetId(p.id)
    setTargetMb(String(p.safeTargetMb))
    setCustomHardCapMb(null)
    setMaxHeight(p.suggestedMaxHeight)
    setFps(p.suggestedFps)
    clearStaleResult()
  }

  const clearTargetPreset = () => {
    setActivePresetId(null)
    setTargetMb('')
    setCustomHardCapMb(null)
    setMaxHeight(0)
    setFps(0)
    clearStaleResult()
  }

  const parsedTargetMb = useMemo(() => parseTargetMb(targetMb), [targetMb])

  const sourceBitrate = useMemo(() => {
    if (!video || effectiveDuration <= 0) return null
    return Math.round((video.size * 8) / effectiveDuration)
  }, [video, effectiveDuration])

  // Only specify explicit audioBitrate in Target MB mode; Free Quality Mode lets encoder/preset decide.
  const effectiveAudioBitrate = useMemo(() => {
    if (mute) return undefined
    if (!video || parsedTargetMb === null || effectiveDuration <= 0) {
      return undefined
    }
    return chooseTargetAudioBitrate(parsedTargetMb, effectiveDuration, false)
  }, [mute, parsedTargetMb, video, effectiveDuration])

  const bitratePlan = useMemo(() => {
    if (!video || parsedTargetMb === null || effectiveDuration <= 0) {
      return null
    }
    return computeTargetVideoBitrate({
      targetMb: parsedTargetMb,
      durationSec: effectiveDuration,
      audioBps: mute ? 0 : (effectiveAudioBitrate ?? 0),
      sourceBytes: video.size,
      minBps: MIN_VIDEO_BITRATE,
      maxBps: MAX_VIDEO_BITRATE,
    })
  }, [video, parsedTargetMb, effectiveDuration, mute, effectiveAudioBitrate])

  const computedVideoBitrate = bitratePlan?.videoBitrate

  const hardCapMb = useMemo(() => {
    if (activePlatformPreset) return activePlatformPreset.capMb
    if (customHardCapMb !== null) return customHardCapMb
    return parsedTargetMb
  }, [activePlatformPreset, customHardCapMb, parsedTargetMb])

  const executeCompression = (override?: {
    videoBitrate?: number
    audioBitrate?: number
    quality?: VideoQualityPreset
    maxHeight?: number
    fps?: number
  }) => {
    if (!video) return
    const nextMaxRes = override?.maxHeight ?? maxHeight
    const nextFps = override?.fps ?? fps
    const nextBitrate =
      override && 'videoBitrate' in override
        ? override.videoBitrate
        : computedVideoBitrate
    const nextAudioBitrate = mute
      ? undefined
      : override && 'audioBitrate' in override
        ? override.audioBitrate
        : effectiveAudioBitrate
    const nextQuality = override?.quality ?? preset
    const suffix = activePlatformPreset
      ? `-${activePlatformPreset.capMb}mb`
      : '-compressed'

    // Portrait-aware scaling: cap short edge without upscaling
    let scaleWidth: number | undefined
    let scaleHeight: number | undefined
    if (nextMaxRes > 0) {
      if (effectiveWidth > 0 && effectiveHeight > 0) {
        if (effectiveWidth < effectiveHeight) {
          if (effectiveWidth > nextMaxRes) {
            scaleWidth = nextMaxRes
          }
        } else if (effectiveHeight > nextMaxRes) {
          scaleHeight = nextMaxRes
        }
      } else {
        // Unknown dimensions (unprobable container): ffmpegDriver caps short edge safely
        scaleHeight = nextMaxRes
      }
    }

    void job.execute(({ engineMode, signal, onProgress }) =>
      runVideoJob(
        video.file,
        {
          format,
          quality: nextQuality,
          videoBitrate: nextBitrate,
          audioBitrate: nextAudioBitrate,
          width: scaleWidth,
          height: scaleHeight,
          frameRate: nextFps > 0 ? nextFps : undefined,
          mute,
          forceTranscode: true,
          filenameSuffix: suffix,
        },
        { engineMode, signal, onProgress },
      ),
    )
  }

  const canTightenFurther = useMemo(() => {
    if (!video || !hardCapMb) return false
    if (effectiveDuration <= 0) {
      return (
        preset !== 'very-low' ||
        maxHeight === 0 ||
        maxHeight > 360 ||
        fps === 0 ||
        fps > 15
      )
    }
    const atBitrateFloor =
      bitratePlan !== null && bitratePlan.videoBitrate <= MIN_VIDEO_BITRATE
    const atAudioFloor = mute || (effectiveAudioBitrate ?? 128_000) <= 64_000
    const atResFloor = maxHeight > 0 && maxHeight <= 480
    const atFpsFloor = fps > 0 && fps <= 24
    return !(atBitrateFloor && atAudioFloor && atResFloor && atFpsFloor)
  }, [
    video,
    hardCapMb,
    effectiveDuration,
    preset,
    maxHeight,
    fps,
    bitratePlan,
    mute,
    effectiveAudioBitrate,
  ])

  const handleTightenRetry = () => {
    if (!video || !hardCapMb || !canTightenFurther) return
    const audioBps = mute ? 0 : 64_000

    if (effectiveDuration <= 0) {
      const nextPreset = nextLowerQuality(preset)
      const alreadyMinQuality = preset === 'very-low'
      const nextHeight =
        maxHeight === 0 || maxHeight > 480
          ? 480
          : alreadyMinQuality && maxHeight > 360
            ? 360
            : maxHeight
      const nextFps =
        fps === 0 || fps > 24
          ? 24
          : alreadyMinQuality && fps > 15
            ? 15
            : fps
      setPreset(nextPreset)
      setMaxHeight(nextHeight)
      setFps(nextFps)
      executeCompression({
        videoBitrate: undefined,
        audioBitrate: mute ? undefined : audioBps,
        quality: nextPreset,
        maxHeight: nextHeight,
        fps: nextFps,
      })
      return
    }

    if (!activePlatformPreset && customHardCapMb === null) {
      setCustomHardCapMb(hardCapMb)
    }

    const currentTarget = parsedTargetMb ?? hardCapMb
    const tighterMb = Math.max(
      MIN_TARGET_MB,
      Number((currentTarget * 0.82).toFixed(2)),
    )
    const nextHeight = maxHeight === 0 || maxHeight > 480 ? 480 : maxHeight
    const nextFps = fps === 0 || fps > 24 ? 24 : fps
    setTargetMb(String(tighterMb))
    setMaxHeight(nextHeight)
    setFps(nextFps)

    const nextPlan = computeTargetVideoBitrate({
      targetMb: tighterMb,
      durationSec: effectiveDuration,
      audioBps,
      sourceBytes: video.size,
      minBps: MIN_VIDEO_BITRATE,
      maxBps: MAX_VIDEO_BITRATE,
    })

    executeCompression({
      videoBitrate: nextPlan?.videoBitrate ?? MIN_VIDEO_BITRATE,
      audioBitrate: mute ? undefined : audioBps,
      maxHeight: nextHeight,
      fps: nextFps,
    })
  }

  const canTryStronger = useMemo(() => {
    if (!video) return false
    const atResFloor = maxHeight > 0 && maxHeight <= 360
    const atFpsFloor = fps > 0 && fps <= 15
    if (bitratePlan && effectiveDuration > 0) {
      const atBitrateFloor = bitratePlan.videoBitrate <= MIN_VIDEO_BITRATE
      const atAudioFloor = mute || (effectiveAudioBitrate ?? 128_000) <= 64_000
      return !(atBitrateFloor && atAudioFloor && atResFloor && atFpsFloor)
    }
    return !(preset === 'very-low' && atResFloor && atFpsFloor)
  }, [
    video,
    maxHeight,
    fps,
    bitratePlan,
    effectiveDuration,
    mute,
    effectiveAudioBitrate,
    preset,
  ])

  const handleTryStrongerCompression = () => {
    if (!video || !canTryStronger) return
    const nextHeight = nextLowerResolution(maxHeight)
    const nextFps = nextLowerFps(fps)
    const nextPreset = nextLowerQuality(preset)
    setMaxHeight(nextHeight)
    setFps(nextFps)
    setPreset(nextPreset)

    if (bitratePlan && effectiveDuration > 0) {
      const audioBps = mute ? 0 : 64_000
      const desiredVideoBps = Math.max(
        MIN_VIDEO_BITRATE,
        Math.round(bitratePlan.videoBitrate * 0.65),
      )
      const impliedMb =
        (((desiredVideoBps + audioBps) / 0.9) * effectiveDuration) /
        8 /
        (1024 * 1024)
      const strongerMb = Math.max(
        MIN_TARGET_MB,
        Number(impliedMb.toFixed(2)),
      )
      if (activePlatformPreset && customHardCapMb === null) {
        setCustomHardCapMb(activePlatformPreset.capMb)
      }
      setActivePresetId(null)
      setTargetMb(String(strongerMb))
      const nextPlan = computeTargetVideoBitrate({
        targetMb: strongerMb,
        durationSec: effectiveDuration,
        audioBps,
        sourceBytes: video.size,
        minBps: MIN_VIDEO_BITRATE,
        maxBps: MAX_VIDEO_BITRATE,
      })
      executeCompression({
        videoBitrate: nextPlan?.videoBitrate ?? MIN_VIDEO_BITRATE,
        audioBitrate: mute ? undefined : audioBps,
        quality: nextPreset,
        maxHeight: nextHeight,
        fps: nextFps,
      })
      return
    }

    executeCompression({
      videoBitrate: undefined,
      audioBitrate: undefined,
      quality: nextPreset,
      maxHeight: nextHeight,
      fps: nextFps,
    })
  }

  const isSourceAlreadyUnderCap = Boolean(
    video && hardCapMb && video.size <= hardCapMb * 1024 * 1024,
  )

  const isLargeFile = Boolean(video && video.size > LARGE_FILE_WARN_BYTES)

  const isDurationMissingForTarget = Boolean(
    video && probeDone && effectiveDuration <= 0 && parsedTargetMb !== null,
  )

  const needsTightCapSuggestion = Boolean(
    video &&
      computedVideoBitrate &&
      computedVideoBitrate < 520_000 &&
      (maxHeight === 0 || maxHeight > 480 || fps === 0 || fps > 24),
  )

  const resultLargerThanOriginal = Boolean(
    video && job.result && job.result.size >= video.size,
  )

  const resultFitsCap = Boolean(
    job.result && hardCapMb && job.result.size <= hardCapMb * 1024 * 1024,
  )

  const handleTargetMbBlur = () => {
    const trimmed = targetMb.trim()
    if (!trimmed) {
      setTargetMb('')
      setCustomHardCapMb(null)
      return
    }
    const val = Number(trimmed)
    if (!Number.isFinite(val) || val <= 0) {
      setTargetMb('')
      setCustomHardCapMb(null)
      clearStaleResult()
      return
    }
    const clamped = Math.min(MAX_TARGET_MB, Math.max(MIN_TARGET_MB, val))
    const formatted = String(Number(clamped.toFixed(2)))
    setTargetMb(formatted)
    if (!activePlatformPreset) {
      setCustomHardCapMb(Number(formatted))
    }
  }

  return (
    <div className="space-y-5">
      {/* First-Screen 1-Click Discord / Slack / Gmail Target Size Presets */}
      <ToolPanel>
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="pt-label">{copy.quickPresetEyebrow}</span>
            <ToolBadge tone="accent">
              <Zap className="h-3 w-3" />
              {copy.quickPresetBadge}
            </ToolBadge>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            {PLATFORM_PRESETS.map((p) => {
              const active = activePresetId === p.id
              return (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={active}
                  disabled={job.running}
                  onClick={() => applyPlatformPreset(p)}
                  className={`flex cursor-pointer flex-col items-start border px-3 py-2 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                    active
                      ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                      : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)] hover:border-[var(--pt-accent)]'
                  }`}
                  style={{ borderRadius: 'var(--pt-radius-input)' }}
                >
                  <span className="pt-mono text-xs font-bold">
                    {p.label[locale]}
                  </span>
                  <span
                    className={`mt-0.5 text-[11px] ${
                      active ? 'opacity-90' : 'text-[var(--pt-ink-muted)]'
                    }`}
                  >
                    {p.sub[locale]}
                  </span>
                </button>
              )
            })}

            <button
              type="button"
              aria-pressed={activePresetId === null && !targetMb}
              disabled={job.running}
              onClick={clearTargetPreset}
              className={`flex cursor-pointer flex-col items-start justify-center border px-3 py-2 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                activePresetId === null && !targetMb
                  ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                  : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)] hover:border-[var(--pt-accent)]'
              }`}
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <span className="pt-mono text-xs font-bold">
                {copy.customQualityBtn}
              </span>
            </button>
          </div>

          <p className="text-xs text-[var(--pt-ink-muted)]">
            {activePlatformPreset
              ? copy.quickPresetHint(
                  activePlatformPreset.capMb,
                  activePlatformPreset.safeTargetMb,
                )
              : copy.quickPresetIdleHint}
          </p>
        </div>
      </ToolPanel>

      <VideoDropzone
        onFile={handleFile}
        compact={Boolean(displayVideo)}
        currentVideo={displayVideo}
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
              sub={
                bitratePlan?.cappedBySource
                  ? copy.cappedBelowSource
                  : undefined
              }
            />
          </div>

          {isLargeFile && (
            <div
              className="flex items-center gap-2 border border-[var(--pt-warning)]/50 bg-[var(--pt-warning)]/10 px-3.5 py-2.5 text-xs text-[var(--pt-ink)]"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <AlertTriangle className="h-4 w-4 shrink-0 text-[var(--pt-warning)]" />
              <span>{copy.largeFileWarning(formatBytes(video.size))}</span>
            </div>
          )}

          {isDurationMissingForTarget && (
            <div
              className="flex items-center gap-2 border border-[var(--pt-warning)]/50 bg-[var(--pt-warning)]/10 px-3.5 py-2.5 text-xs text-[var(--pt-ink)]"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <AlertTriangle className="h-4 w-4 shrink-0 text-[var(--pt-warning)]" />
              <span>{copy.durationUnavailableWarning}</span>
            </div>
          )}

          {isSourceAlreadyUnderCap && hardCapMb && (
            <div
              className="flex items-center gap-2 border border-[var(--pt-success)]/50 bg-[var(--pt-success)]/10 px-3.5 py-2.5 text-xs text-[var(--pt-ink)]"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--pt-success)]" />
              <span>
                {activePlatformPreset
                  ? copy.alreadyUnderPlatformCap(
                      formatBytes(video.size),
                      activePlatformPreset.label[locale],
                    )
                  : copy.alreadyUnderCap(formatBytes(video.size), hardCapMb)}
              </span>
            </div>
          )}

          {bitratePlan?.belowMinimum && parsedTargetMb !== null && (
            <div
              className="flex flex-wrap items-center justify-between gap-2 border border-[var(--pt-warning)]/50 bg-[var(--pt-warning)]/10 px-3.5 py-2.5 text-xs text-[var(--pt-ink)]"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <span className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 text-[var(--pt-warning)]" />
                {copy.belowMinTargetWarning(
                  String(parsedTargetMb),
                  bitratePlan.minPossibleMb.toFixed(1),
                )}
              </span>
              {!mute && (
                <ToolButton
                  variant="secondary"
                  size="sm"
                  disabled={job.running}
                  onClick={() => {
                    setMute(true)
                    clearStaleResult()
                  }}
                >
                  {copy.muteAudioQuickBtn}
                </ToolButton>
              )}
            </div>
          )}

          {needsTightCapSuggestion && !isSourceAlreadyUnderCap && (
            <div
              className="flex flex-wrap items-center justify-between gap-2 border border-[var(--pt-warning)]/50 bg-[var(--pt-warning)]/10 px-3.5 py-2.5 text-xs text-[var(--pt-ink)]"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <span className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 text-[var(--pt-warning)]" />
                {copy.tightBitrateHint}
              </span>
              <ToolButton
                variant="secondary"
                size="sm"
                disabled={job.running}
                onClick={() => {
                  setMaxHeight(480)
                  setFps(24)
                  clearStaleResult()
                }}
              >
                {copy.applyCompactCapBtn}
              </ToolButton>
            </div>
          )}

          <ToolPanel
            eyebrow={copy.eyebrow}
            title={copy.title}
            actions={
              <ToolButton
                variant="primary"
                size="sm"
                onClick={() => executeCompression()}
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
                    size="sm"
                    value={format}
                    disabled={job.running}
                    onChange={(e) => {
                      setFormat(e.target.value as VideoContainerFormat)
                      clearStaleResult()
                    }}
                  >
                    <option value="mp4">{copy.formatMp4}</option>
                    <option value="webm">{copy.formatWebm}</option>
                  </ToolSelect>
                </ToolField>

                <ToolField label={copy.presetLabel}>
                  <ToolSelect
                    size="sm"
                    value={preset}
                    disabled={job.running || Boolean(computedVideoBitrate)}
                    onChange={(e) => {
                      setPreset(e.target.value as VideoQualityPreset)
                      clearStaleResult()
                    }}
                  >
                    <option value="high">{copy.presetHigh}</option>
                    <option value="medium">{copy.presetBalanced}</option>
                    <option value="low">{copy.presetCompact}</option>
                    <option value="very-low">{copy.presetTiny}</option>
                  </ToolSelect>
                </ToolField>

                <ToolField label={copy.targetMbLabel} hint={copy.targetMbHint}>
                  <div className="flex items-center gap-2">
                    <ToolInput
                      size="sm"
                      type="text"
                      inputMode="decimal"
                      placeholder={copy.targetMbPlaceholder}
                      value={targetMb}
                      disabled={job.running}
                      className="min-w-0 flex-1"
                      onChange={(e) => {
                        setActivePresetId(null)
                        const val = e.target.value
                        setTargetMb(val)
                        setCustomHardCapMb(parseTargetMb(val))
                        clearStaleResult()
                      }}
                      onBlur={handleTargetMbBlur}
                    />
                    {targetMb && (
                      <ToolButton
                        variant="ghost"
                        size="sm"
                        disabled={job.running}
                        className="shrink-0"
                        onClick={() => {
                          setActivePresetId(null)
                          setTargetMb('')
                          setCustomHardCapMb(null)
                          clearStaleResult()
                        }}
                      >
                        {copy.clear}
                      </ToolButton>
                    )}
                  </div>
                </ToolField>

                <ToolField label={copy.maxHeightLabel}>
                  <ToolSelect
                    size="sm"
                    value={String(maxHeight)}
                    disabled={job.running}
                    onChange={(e) => {
                      setMaxHeight(Number(e.target.value))
                      clearStaleResult()
                    }}
                  >
                    <option value="0">{copy.keepOriginal}</option>
                    <option value="1080">{copy.res1080}</option>
                    <option value="720">{copy.res720}</option>
                    <option value="480">{copy.res480}</option>
                    <option value="360">{copy.res360}</option>
                  </ToolSelect>
                </ToolField>

                <ToolField label={copy.fpsLabel}>
                  <ToolSelect
                    size="sm"
                    value={String(fps)}
                    disabled={job.running}
                    onChange={(e) => {
                      setFps(Number(e.target.value))
                      clearStaleResult()
                    }}
                  >
                    <option value="0">{copy.keepOriginal}</option>
                    <option value="30">{copy.fps30}</option>
                    <option value="24">{copy.fps24}</option>
                    <option value="15">{copy.fps15}</option>
                  </ToolSelect>
                </ToolField>

                <div className="flex items-end pb-1.5">
                  <label
                    className={`flex items-center gap-2 pt-mono text-xs text-[var(--pt-ink)] ${
                      job.running
                        ? 'cursor-not-allowed opacity-50'
                        : 'cursor-pointer'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={mute}
                      disabled={job.running}
                      onChange={(e) => {
                        setMute(e.target.checked)
                        clearStaleResult()
                      }}
                      className="h-4 w-4 accent-[var(--pt-accent)]"
                    />
                    <span>{copy.muteAudio}</span>
                  </label>
                </div>
              </div>

              {isSafari && format === 'webm' && (
                <div
                  className="flex items-center gap-2 border border-[var(--pt-warning)]/50 bg-[var(--pt-warning)]/10 px-3 py-2 text-xs text-[var(--pt-ink)]"
                  style={{ borderRadius: 'var(--pt-radius-input)' }}
                >
                  <Info className="h-4 w-4 shrink-0 text-[var(--pt-warning)]" />
                  <span>{copy.safariWebmHint}</span>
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

          {job.result && (
            <div className="space-y-3">
              {resultLargerThanOriginal ? (
                <div
                  className="flex flex-wrap items-center justify-between gap-2 border border-[var(--pt-warning)]/50 bg-[var(--pt-warning)]/10 px-4 py-3 text-xs text-[var(--pt-ink)]"
                  style={{ borderRadius: 'var(--pt-radius-input)' }}
                >
                  <div className="flex items-center gap-2 font-medium">
                    <AlertTriangle className="h-4 w-4 shrink-0 text-[var(--pt-warning)]" />
                    <span>
                      {copy.largerThanOriginalWarning(
                        formatBytes(job.result.size),
                        formatBytes(video.size),
                      )}
                      {!canTryStronger ? ` ${copy.strongerFloorHint}` : ''}
                    </span>
                  </div>
                  {canTryStronger && (
                    <ToolButton
                      variant="primary"
                      size="sm"
                      disabled={job.running}
                      onClick={handleTryStrongerCompression}
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>{copy.tryStrongerBtn}</span>
                    </ToolButton>
                  )}
                </div>
              ) : hardCapMb ? (
                <div
                  className={`flex flex-wrap items-center justify-between gap-2 border px-4 py-3 text-xs text-[var(--pt-ink)] ${
                    resultFitsCap
                      ? 'border-[var(--pt-success)]/50 bg-[var(--pt-success)]/10'
                      : 'border-[var(--pt-warning)]/50 bg-[var(--pt-warning)]/10'
                  }`}
                  style={{ borderRadius: 'var(--pt-radius-input)' }}
                >
                  <div className="flex items-center gap-2 font-medium">
                    {resultFitsCap ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--pt-success)]" />
                    ) : (
                      <AlertTriangle className="h-4 w-4 shrink-0 text-[var(--pt-warning)]" />
                    )}
                    <span>
                      {resultFitsCap
                        ? copy.fitSuccess(formatBytes(job.result.size), hardCapMb)
                        : `${copy.fitOvershoot(formatBytes(job.result.size), hardCapMb)}${
                            !canTightenFurther ? ` ${copy.tightenFloorHint}` : ''
                          }`}
                    </span>
                  </div>
                  {!resultFitsCap && canTightenFurther && (
                    <ToolButton
                      variant="primary"
                      size="sm"
                      disabled={job.running}
                      onClick={handleTightenRetry}
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>{copy.retrySmallerBtn}</span>
                    </ToolButton>
                  )}
                </div>
              ) : null}

              <VideoOutputCard result={job.result} originalSize={video.size} />
            </div>
          )}
        </>
      )}
    </div>
  )
}
