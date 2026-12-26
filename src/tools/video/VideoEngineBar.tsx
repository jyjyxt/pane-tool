import { Cpu, Layers, Loader2, X, Zap } from 'lucide-react'
import { ToolBadge, ToolButton, cn } from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import type {
  ResolvedVideoEngine,
  VideoEngineMode,
  VideoProgressEvent,
} from './types'

const ENGINE_COPY: Record<
  LocaleId,
  {
    engineLabel: string
    modeAuto: string
    modeWebcodecs: string
    modeFfmpeg: string
    stagePreparing: string
    stageLoadingFfmpeg: string
    stageProcessing: string
    stageFinalizing: string
    badgeWebcodecs: string
    badgeFfmpeg: string
    badgeNative: string
    cancel: string
    elapsed: (ms: number) => string
    fallbackHint: (reason: string) => string
  }
> = {
  en: {
    engineLabel: 'Engine',
    modeAuto: 'Auto (Hardware + FFmpeg)',
    modeWebcodecs: 'WebCodecs Fast',
    modeFfmpeg: 'FFmpeg Compat',
    stagePreparing: 'Preparing stream…',
    stageLoadingFfmpeg: 'Loading FFmpeg.wasm core (~31 MB, cached)…',
    stageProcessing: 'Processing media…',
    stageFinalizing: 'Finalizing output…',
    badgeWebcodecs: 'WebCodecs GPU',
    badgeFfmpeg: 'FFmpeg.wasm',
    badgeNative: 'Browser Native',
    cancel: 'Cancel',
    elapsed: (ms) => `${(ms / 1000).toFixed(2)}s`,
    fallbackHint: (reason) => `Auto-switched to FFmpeg: ${reason}`,
  },
  'zh-CN': {
    engineLabel: '处理引擎',
    modeAuto: '智能（硬件加速 + FFmpeg 兜底）',
    modeWebcodecs: 'WebCodecs 极速',
    modeFfmpeg: 'FFmpeg 兼容',
    stagePreparing: '正在解析媒体流…',
    stageLoadingFfmpeg: '首次加载 FFmpeg.wasm 核心（约 31 MB，将自动缓存）…',
    stageProcessing: '正在本地处理视频…',
    stageFinalizing: '正在封装输出文件…',
    badgeWebcodecs: 'WebCodecs 硬件加速',
    badgeFfmpeg: 'FFmpeg 兼容引擎',
    badgeNative: '浏览器原生',
    cancel: '取消',
    elapsed: (ms) => `${(ms / 1000).toFixed(2)} 秒`,
    fallbackHint: (reason) => `已自动切换至 FFmpeg 兼容引擎：${reason}`,
  },
  ja: {
    engineLabel: 'エンジン',
    modeAuto: '自動（ハードウェア + FFmpeg）',
    modeWebcodecs: 'WebCodecs 高速',
    modeFfmpeg: 'FFmpeg 互換',
    stagePreparing: 'ストリームを解析中…',
    stageLoadingFfmpeg: 'FFmpeg.wasm コア読込中（約31MB・キャッシュ対応）…',
    stageProcessing: 'ローカルで処理中…',
    stageFinalizing: '出力ファイルを生成中…',
    badgeWebcodecs: 'WebCodecs 高速',
    badgeFfmpeg: 'FFmpeg 互換',
    badgeNative: 'ブラウザネイティブ',
    cancel: 'キャンセル',
    elapsed: (ms) => `${(ms / 1000).toFixed(2)}秒`,
    fallbackHint: (reason) => `FFmpeg 互換モードへ自動切替: ${reason}`,
  },
}

export function EngineResultBadge({
  engine,
  elapsedMs,
}: {
  engine: ResolvedVideoEngine
  elapsedMs?: number
}) {
  const copy = useLocalizedCopy(ENGINE_COPY)
  const label =
    engine === 'webcodecs'
      ? copy.badgeWebcodecs
      : engine === 'ffmpeg'
        ? copy.badgeFfmpeg
        : copy.badgeNative

  return (
    <ToolBadge tone={engine === 'ffmpeg' ? 'accent2' : 'accent'}>
      {engine === 'ffmpeg' ? (
        <Cpu className="h-3 w-3" />
      ) : (
        <Zap className="h-3 w-3" />
      )}
      <span>
        {label}
        {elapsedMs !== undefined ? ` · ${copy.elapsed(elapsedMs)}` : ''}
      </span>
    </ToolBadge>
  )
}

export function VideoEngineSelector({
  value,
  onChange,
  disabled = false,
  ffmpegOnly = false,
}: {
  value: VideoEngineMode
  onChange: (next: VideoEngineMode) => void
  disabled?: boolean
  ffmpegOnly?: boolean
}) {
  const copy = useLocalizedCopy(ENGINE_COPY)
  const modes: Array<{ id: VideoEngineMode; label: string }> = ffmpegOnly
    ? [{ id: 'ffmpeg', label: copy.modeFfmpeg }]
    : [
        { id: 'auto', label: copy.modeAuto },
        { id: 'webcodecs', label: copy.modeWebcodecs },
        { id: 'ffmpeg', label: copy.modeFfmpeg },
      ]

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="inline-flex items-center gap-1 pt-mono text-[0.75rem] font-bold tracking-[0.12em] text-[var(--pt-ink-muted)] uppercase">
        <Layers className="h-3 w-3" />
        {copy.engineLabel}
      </span>
      <div className="flex flex-wrap items-center gap-1">
        {modes.map((m) => {
          const active = value === m.id
          return (
            <button
              key={m.id}
              type="button"
              aria-pressed={active}
              disabled={disabled}
              onClick={() => onChange(m.id)}
              className={cn(
                'cursor-pointer border px-2 py-0.5 pt-mono text-[0.75rem] font-semibold transition-colors disabled:opacity-50',
                active
                  ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                  : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-elevated)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-border)]',
              )}
              style={{ borderRadius: 'var(--pt-radius-pill)' }}
            >
              {m.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}

export function VideoProgressPanel({
  running,
  progress,
  error,
  fallbackReason,
  onCancel,
}: {
  running: boolean
  progress: VideoProgressEvent | null
  error: string | null
  fallbackReason?: string
  onCancel?: () => void
}) {
  const copy = useLocalizedCopy(ENGINE_COPY)

  if (!running && !error && !fallbackReason) return null

  const pct = progress ? Math.round(Math.min(1, Math.max(0, progress.progress)) * 100) : 0
  const stageText =
    progress?.stage === 'loading-ffmpeg'
      ? copy.stageLoadingFfmpeg
      : progress?.stage === 'finalizing'
        ? copy.stageFinalizing
        : progress?.stage === 'preparing'
          ? copy.stagePreparing
          : copy.stageProcessing

  return (
    <div className="space-y-2">
      {running && (
        <div
          className="border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] p-3"
          style={{ borderRadius: 'var(--pt-radius-input)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--pt-ink)]">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--pt-accent)]" />
              <span>{stageText}</span>
              {progress && <EngineResultBadge engine={progress.engine} />}
            </div>
            <div className="flex items-center gap-2">
              <span className="pt-mono text-xs font-bold tabular-nums text-[var(--pt-accent)]">
                {pct}%
              </span>
              {onCancel && (
                <ToolButton variant="ghost" size="sm" onClick={onCancel}>
                  <X className="h-3 w-3" />
                  <span>{copy.cancel}</span>
                </ToolButton>
              )}
            </div>
          </div>

          <div className="mt-2 h-2 w-full overflow-hidden border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)]">
            <div
              className="h-full bg-[var(--pt-accent)] transition-[width] duration-150"
              style={{ width: `${Math.max(4, pct)}%` }}
            />
          </div>

          {progress?.detail && (
            <div className="mt-1.5 pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
              {progress.detail}
            </div>
          )}
        </div>
      )}

      {!running && fallbackReason && !error && (
        <div
          className="border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-3 py-2 pt-mono text-xs text-[var(--pt-ink-soft)]"
          style={{ borderRadius: 'var(--pt-radius-input)' }}
        >
          {copy.fallbackHint(fallbackReason)}
        </div>
      )}

      {error && (
        <div
          className="border border-[var(--pt-danger)] bg-[var(--pt-surface-elevated)] px-3.5 py-2.5 text-xs text-[var(--pt-danger)]"
          style={{ borderRadius: 'var(--pt-radius-input)' }}
        >
          {error}
        </div>
      )}
    </div>
  )
}
