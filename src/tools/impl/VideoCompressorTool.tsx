import { AlertTriangle, CheckCircle2, RefreshCw, SlidersHorizontal, Zap } from 'lucide-react'
import { useMemo, useState } from 'react'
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
import { runVideoJob, useVideoJob } from '#/tools/video/videoPipeline'
import { formatBitrate, formatBytes } from '#/tools/video/videoUtils'

type PlatformPresetId = 'discord-8' | 'discord-10' | 'slack-15' | 'gmail-25' | 'nitro-50'

interface PlatformTargetPreset {
  id: PlatformPresetId
  capMb: number
  /** Safe target MB leaving headroom for MP4/WebM container & muxing overhead */
  safeTargetMb: number
  suggestedMaxHeight: number
  suggestedFps: number
  labelEn: string
  labelZh: string
  labelJa: string
  subEn: string
  subZh: string
  subJa: string
}

const PLATFORM_PRESETS: readonly PlatformTargetPreset[] = [
  {
    id: 'discord-8',
    capMb: 8,
    safeTargetMb: 7.5,
    suggestedMaxHeight: 720,
    suggestedFps: 30,
    labelEn: 'Discord 8 MB',
    labelZh: 'Discord 8 MB',
    labelJa: 'Discord 8 MB',
    subEn: '8mb.video local alt',
    subZh: '经典 8MB 上限',
    subJa: '8mb.video 代替',
  },
  {
    id: 'discord-10',
    capMb: 10,
    safeTargetMb: 9.4,
    suggestedMaxHeight: 720,
    suggestedFps: 30,
    labelEn: 'Discord 10 MB',
    labelZh: 'Discord 10 MB',
    labelJa: 'Discord 10 MB',
    subEn: 'Free tier limit',
    subZh: 'Discord 免费上限',
    subJa: '無料枠上限',
  },
  {
    id: 'slack-15',
    capMb: 15,
    safeTargetMb: 14.2,
    suggestedMaxHeight: 720,
    suggestedFps: 30,
    labelEn: 'Slack / Chat 15 MB',
    labelZh: 'Slack / 聊天 15 MB',
    labelJa: 'Slack / 共有 15 MB',
    subEn: 'Crisp clip sharing',
    subZh: '团队录屏速传',
    subJa: '画面録画共有向け',
  },
  {
    id: 'gmail-25',
    capMb: 25,
    safeTargetMb: 23.8,
    suggestedMaxHeight: 1080,
    suggestedFps: 0,
    labelEn: 'Gmail 25 MB',
    labelZh: 'Gmail / 邮件 25 MB',
    labelJa: 'Gmail 添付 25 MB',
    subEn: 'Email attachment cap',
    subZh: '邮件附件安全上限',
    subJa: 'メール添付上限',
  },
  {
    id: 'nitro-50',
    capMb: 50,
    safeTargetMb: 48,
    suggestedMaxHeight: 1080,
    suggestedFps: 0,
    labelEn: 'Discord Nitro 50 MB',
    labelZh: 'Discord Nitro 50 MB',
    labelJa: 'Discord Nitro 50 MB',
    subEn: 'High-bitrate HD',
    subZh: '高清大附件',
    subJa: '高画質 HD',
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
  alreadyUnderCap: (size: string, capMb: number) => string
  tightBitrateHint: string
  applyCompactCapBtn: string
  fitSuccess: (outSize: string, capMb: number) => string
  fitOvershoot: (outSize: string, capMb: number) => string
  retrySmallerBtn: string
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
    presetLabel: 'Compression Level',
    targetMbLabel: 'Target File Size (MB, optional)',
    targetMbHint: 'Auto-calculates bitrate',
    targetMbPlaceholder: 'e.g. 9.4',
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
    alreadyUnderCap: (sz, cap) =>
      `Source is already ${sz} (under ${cap} MB) — you can upload as-is or compress further.`,
    tightBitrateHint:
      'Long clip for this MB target: capping resolution to 480p and 24 FPS keeps text & motion sharper.',
    applyCompactCapBtn: 'Apply 480p · 24 FPS',
    fitSuccess: (sz, cap) =>
      `Ready to upload — output is ${sz}, safely under the ${cap} MB limit.`,
    fitOvershoot: (sz, cap) =>
      `Output (${sz}) landed slightly over ${cap} MB due to encoder variance.`,
    retrySmallerBtn: 'Auto-Tighten & Re-compress',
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
    presetLabel: '压缩档位',
    targetMbLabel: '目标文件大小（MB，可选）',
    targetMbHint: '按时长自动反算码率',
    targetMbPlaceholder: '例如 9.4',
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
    alreadyUnderCap: (sz, cap) =>
      `原视频仅 ${sz}，已低于 ${cap} MB 上限；如需继续瘦身可直接点击压缩。`,
    tightBitrateHint:
      '该视频时长相对目标体积较长：建议降至 480p · 24 FPS，比高分辨率低码率更清晰。',
    applyCompactCapBtn: '一键设 480p · 24 FPS',
    fitSuccess: (sz, cap) =>
      `达标可直接发送 — 成品体积 ${sz}，已稳控在 ${cap} MB 限制以内。`,
    fitOvershoot: (sz, cap) =>
      `成品（${sz}）因编码波动略超出 ${cap} MB 上限。`,
    retrySmallerBtn: '一键收紧码率重新压制',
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
    presetLabel: '圧縮レベル',
    targetMbLabel: '目標ファイルサイズ（MB・任意）',
    targetMbHint: '再生時間から自動計算',
    targetMbPlaceholder: '例: 9.4',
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
    alreadyUnderCap: (sz, cap) =>
      `元動画はすでに ${sz}（${cap} MB 未満）です。さらに軽くしたい場合のみ圧縮してください。`,
    tightBitrateHint:
      '長尺クリップのため、480p・24 FPS に落とすと低ビットレートでも画質崩れを抑えられます。',
    applyCompactCapBtn: '480p・24 FPS を適用',
    fitSuccess: (sz, cap) =>
      `アップロード可能 — 出力 ${sz} は ${cap} MB 上限内に収まりました。`,
    fitOvershoot: (sz, cap) =>
      `出力（${sz}）が ${cap} MB をわずかに超えました。`,
    retrySmallerBtn: 'ビットレートを絞って再圧縮',
  },
}

function getPlatformLabel(p: PlatformTargetPreset, locale: LocaleId): string {
  if (locale === 'zh-CN') return p.labelZh
  if (locale === 'ja') return p.labelJa
  return p.labelEn
}

function getPlatformSub(p: PlatformTargetPreset, locale: LocaleId): string {
  if (locale === 'zh-CN') return p.subZh
  if (locale === 'ja') return p.subJa
  return p.subEn
}

export function VideoCompressorTool() {
  const { locale } = useI18n()
  const copy = useLocalizedCopy(COMPRESSOR_COPY)
  const job = useVideoJob()
  const { video, handleFile, clear } = useLoadedVideo(() => job.clearResult())

  const [activePresetId, setActivePresetId] = useState<PlatformPresetId | null>('discord-10')
  const [format, setFormat] = useState<VideoContainerFormat>('mp4')
  const [preset, setPreset] = useState<VideoQualityPreset>('low')
  const [targetMb, setTargetMb] = useState('9.4')
  const [customHardCapMb, setCustomHardCapMb] = useState<number | null>(null)
  const [maxHeight, setMaxHeight] = useState(720)
  const [fps, setFps] = useState(30)
  const [mute, setMute] = useState(false)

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
    job.clearResult()
  }

  const clearTargetPreset = () => {
    setActivePresetId(null)
    setTargetMb('')
    setCustomHardCapMb(null)
    setMaxHeight(0)
    setFps(0)
  }

  const sourceBitrate = useMemo(() => {
    if (!video || video.duration <= 0) return null
    return Math.round((video.size * 8) / video.duration)
  }, [video])

  const effectiveAudioBitrate = useMemo(() => {
    if (mute) return 0
    const mb = Number(targetMb)
    if (!video || !Number.isFinite(mb) || mb <= 0 || video.duration <= 0) {
      return 96_000
    }
    const rawTotalBps = (mb * 1024 * 1024 * 8) / video.duration
    if (rawTotalBps < 550_000) return 64_000
    if (mb >= 24) return 128_000
    return 96_000
  }, [mute, targetMb, video])

  const computedVideoBitrate = useMemo(() => {
    const mb = Number(targetMb)
    if (!video || !Number.isFinite(mb) || mb <= 0 || video.duration <= 0) {
      return undefined
    }
    const totalBps = (mb * 1024 * 1024 * 8) / video.duration
    return Math.max(150_000, Math.round(totalBps * 0.9 - effectiveAudioBitrate))
  }, [targetMb, video, effectiveAudioBitrate])

  const hardCapMb = useMemo(() => {
    if (activePlatformPreset) return activePlatformPreset.capMb
    if (customHardCapMb !== null) return customHardCapMb
    const mb = Number(targetMb)
    return Number.isFinite(mb) && mb > 0 ? mb : null
  }, [activePlatformPreset, customHardCapMb, targetMb])

  const executeCompression = (override?: {
    videoBitrate?: number
    audioBitrate?: number
    quality?: VideoQualityPreset
    maxHeight?: number
    fps?: number
  }) => {
    if (!video) return
    const nextHeight = override?.maxHeight ?? maxHeight
    const nextFps = override?.fps ?? fps
    const nextBitrate =
      override && 'videoBitrate' in override
        ? override.videoBitrate
        : computedVideoBitrate
    const nextAudioBitrate = mute
      ? undefined
      : (override?.audioBitrate ?? effectiveAudioBitrate)
    const nextQuality = override?.quality ?? preset
    const shouldScale = nextHeight > 0 && (video.height === 0 || video.height > nextHeight)
    const suffix = activePlatformPreset ? `-${activePlatformPreset.capMb}mb` : '-compressed'

    void job.execute(({ engineMode, signal, onProgress }) =>
      runVideoJob(
        video.file,
        {
          format,
          quality: nextQuality,
          videoBitrate: nextBitrate,
          audioBitrate: nextAudioBitrate,
          height: shouldScale ? nextHeight : undefined,
          frameRate: nextFps > 0 ? nextFps : undefined,
          mute,
          forceTranscode: true,
          filenameSuffix: suffix,
        },
        { engineMode, signal, onProgress },
      ),
    )
  }

  const handleTightenRetry = () => {
    if (!video || !hardCapMb) return
    const audioBps = mute ? 0 : 64_000

    if (!Number.isFinite(video.duration) || video.duration <= 0) {
      const nextPresetMap: Record<VideoQualityPreset, VideoQualityPreset> = {
        'very-high': 'high',
        high: 'medium',
        medium: 'low',
        low: 'very-low',
        'very-low': 'very-low',
      }
      const nextPreset = nextPresetMap[preset]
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

    const parsedTarget = Number(targetMb)
    const currentTarget =
      Number.isFinite(parsedTarget) && parsedTarget > 0 ? parsedTarget : hardCapMb
    const tighterMb = Math.max(0.5, Number((currentTarget * 0.82).toFixed(2)))
    const nextHeight = maxHeight === 0 || maxHeight > 480 ? 480 : maxHeight
    const nextFps = fps === 0 || fps > 24 ? 24 : fps
    setTargetMb(String(tighterMb))
    setMaxHeight(nextHeight)
    setFps(nextFps)

    const totalBps = (tighterMb * 1024 * 1024 * 8) / video.duration
    const nextBitrate = Math.max(150_000, Math.round(totalBps * 0.88 - audioBps))
    executeCompression({
      videoBitrate: nextBitrate,
      audioBitrate: mute ? undefined : audioBps,
      maxHeight: nextHeight,
      fps: nextFps,
    })
  }

  const isSourceAlreadyUnderCap =
    Boolean(video && hardCapMb && video.size <= hardCapMb * 1024 * 1024)

  const needsTightCapSuggestion =
    Boolean(
      video &&
        computedVideoBitrate &&
        computedVideoBitrate < 520_000 &&
        (maxHeight === 0 || maxHeight > 480 || fps === 0 || fps > 24),
    )

  const resultFitsCap =
    Boolean(job.result && hardCapMb && job.result.size <= hardCapMb * 1024 * 1024)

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
                  disabled={job.running}
                  onClick={() => applyPlatformPreset(p)}
                  className={`flex cursor-pointer flex-col items-start border px-3 py-2 text-left transition-colors ${
                    active
                      ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                      : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)] hover:border-[var(--pt-accent)]'
                  }`}
                  style={{ borderRadius: 'var(--pt-radius-input)' }}
                >
                  <span className="pt-mono text-xs font-bold">
                    {getPlatformLabel(p, locale)}
                  </span>
                  <span
                    className={`mt-0.5 text-[11px] ${
                      active ? 'opacity-90' : 'text-[var(--pt-ink-muted)]'
                    }`}
                  >
                    {getPlatformSub(p, locale)}
                  </span>
                </button>
              )
            })}

            <button
              type="button"
              disabled={job.running}
              onClick={clearTargetPreset}
              className={`flex cursor-pointer flex-col items-start justify-center border px-3 py-2 text-left transition-colors ${
                activePresetId === null && !targetMb
                  ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                  : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)] hover:border-[var(--pt-accent)]'
              }`}
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <span className="pt-mono text-xs font-bold">{copy.customQualityBtn}</span>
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

          {isSourceAlreadyUnderCap && hardCapMb && (
            <div
              className="flex items-center gap-2 border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-[var(--pt-ink)]"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>{copy.alreadyUnderCap(formatBytes(video.size), hardCapMb)}</span>
            </div>
          )}

          {needsTightCapSuggestion && !isSourceAlreadyUnderCap && (
            <div
              className="flex flex-wrap items-center justify-between gap-2 border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 text-xs text-[var(--pt-ink)]"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <span className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                {copy.tightBitrateHint}
              </span>
              <ToolButton
                variant="secondary"
                size="sm"
                onClick={() => {
                  setMaxHeight(480)
                  setFps(24)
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
                      onChange={(e) => {
                        setActivePresetId(null)
                        const val = e.target.value
                        setTargetMb(val)
                        const parsed = Number(val)
                        setCustomHardCapMb(
                          Number.isFinite(parsed) && parsed > 0 ? parsed : null,
                        )
                      }}
                    />
                    {targetMb && (
                      <ToolButton
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setActivePresetId(null)
                          setTargetMb('')
                          setCustomHardCapMb(null)
                        }}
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
            <div className="space-y-3">
              {hardCapMb && (
                <div
                  className={`flex flex-wrap items-center justify-between gap-2 border px-4 py-3 text-xs ${
                    resultFitsCap
                      ? 'border-emerald-500/50 bg-emerald-500/10 text-[var(--pt-ink)]'
                      : 'border-amber-500/50 bg-amber-500/10 text-[var(--pt-ink)]'
                  }`}
                  style={{ borderRadius: 'var(--pt-radius-input)' }}
                >
                  <div className="flex items-center gap-2 font-medium">
                    {resultFitsCap ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                    )}
                    <span>
                      {resultFitsCap
                        ? copy.fitSuccess(formatBytes(job.result.size), hardCapMb)
                        : copy.fitOvershoot(formatBytes(job.result.size), hardCapMb)}
                    </span>
                  </div>
                  {!resultFitsCap && (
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
              )}

              <VideoOutputCard result={job.result} originalSize={video.size} />
            </div>
          )}
        </>
      )}
    </div>
  )
}
