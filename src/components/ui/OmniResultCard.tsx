import { ArrowRight, Check, Copy, FileText, Sparkles, Zap } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { trackToolOutput } from '#/lib/analytics'
import { useToolboxStore } from '#/store/useToolboxStore'
import type {
  OmniFieldTone,
  OmniFileDetection,
  OmniTextDetection,
  OmniToolAction,
} from '#/tools/omni/contentSniffer'

const OMNI_CARD_COPY: Record<
  LocaleId,
  {
    instantBadge: string
    copied: string
    openInTool: string
    enterToCopy: string
    localZeroUpload: string
  }
> = {
  en: {
    instantBadge: 'INSTANT COMPUTE',
    copied: 'Copied',
    openInTool: 'Open with payload',
    enterToCopy: '↵ Copy',
    localZeroUpload: '100% local · 0 B uploaded',
  },
  'zh-CN': {
    instantBadge: '即时解析',
    copied: '已复制',
    openInTool: '带入工具继续处理',
    enterToCopy: '↵ 复制',
    localZeroUpload: '100% 纯本地 · 零上传',
  },
  ja: {
    instantBadge: '即時解析',
    copied: 'コピー済み',
    openInTool: 'データ付きで開く',
    enterToCopy: '↵ コピー',
    localZeroUpload: '100% ローカル処理 · アップロードなし',
  },
}

function toneClass(tone: OmniFieldTone | undefined): string {
  switch (tone) {
    case 'accent':
      return 'text-[var(--pt-accent)] font-semibold'
    case 'good':
      return 'text-[var(--pt-success)] font-semibold'
    case 'warn':
      return 'text-[var(--pt-warning)] font-semibold'
    default:
      return 'text-[var(--pt-ink)]'
  }
}

function statusPillClass(tone: OmniFieldTone): string {
  switch (tone) {
    case 'good':
      return 'border-[var(--pt-success)] bg-[var(--pt-surface-alt)] text-[var(--pt-success)]'
    case 'warn':
      return 'border-[var(--pt-warning)] bg-[var(--pt-surface-alt)] text-[var(--pt-warning)]'
    case 'accent':
      return 'border-[var(--pt-accent)] bg-[var(--pt-surface-alt)] text-[var(--pt-accent)]'
    default:
      return 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-muted)]'
  }
}

export function OmniTextResultCard({
  detection,
  compact = false,
  enterCopiesHint = false,
  onRunAction,
  onCopied,
}: {
  detection: OmniTextDetection
  compact?: boolean
  enterCopiesHint?: boolean
  onRunAction: (action: OmniToolAction) => void
  onCopied?: () => void
}) {
  const copy = useLocalizedCopy(OMNI_CARD_COPY)
  const { isToolVisible } = useToolboxStore()
  const [copiedKey, setCopiedKey] = useState<string | null>(null)

  const visibleActions = useMemo(() => {
    const filtered = detection.actions.filter(
      (a) =>
        a.route === 'workflows' ||
        a.route === 'airlock' ||
        a.route === 'airpane' ||
        isToolVisible(a.toolId),
    )
    return filtered.length > 0 ? filtered : detection.actions
  }, [detection.actions, isToolVisible])

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text)
      trackToolOutput('copy', 'omni-desk')
      setCopiedKey(key)
      onCopied?.()
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev))
      }, 1500)
    } catch {
      // ignore clipboard errors
    }
  }

  return (
    <div
      className={
        compact
          ? 'border-b border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-4 py-3'
          : 'space-y-3'
      }
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className="inline-flex shrink-0 items-center gap-1 border border-[var(--pt-accent)] bg-[var(--pt-accent)] px-2 py-0.5 pt-mono text-[0.75rem] font-bold tracking-wider text-[var(--pt-accent-ink)] uppercase"
            style={{ borderRadius: 'var(--pt-radius-pill)' }}
          >
            <Zap className="h-3 w-3" />
            {detection.badge}
          </span>
          {detection.statusBadge && (
            <span
              className={`inline-flex shrink-0 items-center border px-2 py-0.5 pt-mono text-[0.75rem] font-bold tracking-wider uppercase ${statusPillClass(detection.statusBadge.tone)}`}
              style={{ borderRadius: 'var(--pt-radius-pill)' }}
            >
              {detection.statusBadge.label}
            </span>
          )}
          {detection.swatchColor && (
            <span
              className="h-4 w-4 shrink-0 border border-[var(--pt-border)]"
              style={{
                backgroundColor: detection.swatchColor,
                borderRadius: 'var(--pt-radius-pill)',
              }}
              aria-hidden="true"
            />
          )}
          <span className="truncate pt-mono text-xs font-bold text-[var(--pt-ink)]">
            {detection.title}
          </span>
        </div>

        <button
          type="button"
          onClick={() => void handleCopy(detection.primaryCopyValue, 'primary')}
          className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 border border-[var(--pt-accent)] bg-[var(--pt-accent)] px-2.5 py-1 pt-mono text-xs font-semibold text-[var(--pt-accent-ink)] transition-opacity hover:opacity-90"
          style={{ borderRadius: 'var(--pt-radius-pill)' }}
        >
          {copiedKey === 'primary' ? (
            <>
              <Check className="h-3 w-3" />
              <span>{copy.copied}</span>
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" />
              <span>{detection.primaryCopyLabel}</span>
              {enterCopiesHint && (
                <span className="ml-0.5 opacity-75">{copy.enterToCopy}</span>
              )}
            </>
          )}
        </button>
      </div>

      {/* Key/Value Readouts */}
      {detection.fields.length > 0 && (
        <div
          className={`mt-2.5 grid gap-1.5 ${
            detection.fields.length >= 3 ? 'sm:grid-cols-2' : 'grid-cols-1'
          }`}
        >
          {detection.fields.map((field) => (
            <div
              key={`${field.label}-${field.value}`}
              className="flex items-center justify-between gap-2 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-2.5 py-1.5"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <div className="min-w-0">
                <div className="pt-mono text-[0.75rem] font-semibold tracking-wider text-[var(--pt-ink-muted)] uppercase">
                  {field.label}
                </div>
                <div className={`truncate pt-mono text-xs ${toneClass(field.tone)}`}>
                  {field.value}
                </div>
              </div>
              {field.copyValue && (
                <button
                  type="button"
                  onClick={() => void handleCopy(field.copyValue!, field.label)}
                  className="shrink-0 cursor-pointer p-1 text-[var(--pt-ink-muted)] transition-colors hover:text-[var(--pt-accent)]"
                  title={field.copyValue}
                >
                  {copiedKey === field.label ? (
                    <Check className="h-3.5 w-3.5 text-[var(--pt-success)]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Optional Code Preview */}
      {detection.previewCode && (
        <pre
          className="mt-2 max-h-28 overflow-auto border border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] p-2.5 pt-mono text-xs leading-relaxed text-[var(--pt-ink-soft)]"
          style={{ borderRadius: 'var(--pt-radius-input)' }}
        >
          {detection.previewCode}
        </pre>
      )}

      {/* Recommended Tools to Open With Payload */}
      {visibleActions.length > 0 && (
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          <span className="mr-1 inline-flex items-center gap-1 pt-mono text-[0.75rem] font-semibold tracking-wider text-[var(--pt-ink-muted)] uppercase">
            <Sparkles className="h-3 w-3 text-[var(--pt-accent)]" />
            {copy.openInTool}
          </span>
          {visibleActions.map((action, idx) => (
            <button
              key={`${action.route}-${action.toolId}`}
              type="button"
              onClick={() => onRunAction(action)}
              className={`inline-flex cursor-pointer items-center gap-1 border px-2.5 py-1 pt-mono text-xs font-semibold transition-colors ${
                idx === 0
                  ? 'border-[var(--pt-accent)] bg-[var(--pt-surface)] text-[var(--pt-accent)] hover:bg-[var(--pt-accent)] hover:text-[var(--pt-accent-ink)]'
                  : 'border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-ink)] hover:border-[var(--pt-accent)] hover:text-[var(--pt-accent)]'
              }`}
              style={{ borderRadius: 'var(--pt-radius-pill)' }}
            >
              <span>{action.label}</span>
              <ArrowRight className="h-3 w-3 opacity-75" />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export function OmniFileResultCard({
  detection,
  onRunAction,
}: {
  detection: OmniFileDetection
  onRunAction: (action: OmniToolAction) => void
}) {
  const copy = useLocalizedCopy(OMNI_CARD_COPY)
  const { isToolVisible } = useToolboxStore()

  const visibleActions = useMemo(() => {
    const filtered = detection.actions.filter(
      (a) =>
        a.route === 'workflows' ||
        a.route === 'airlock' ||
        a.route === 'airpane' ||
        isToolVisible(a.toolId),
    )
    return filtered.length > 0 ? filtered : detection.actions
  }, [detection.actions, isToolVisible])

  const imagePreviewFiles = useMemo(
    () =>
      detection.files
        .filter((f) => f.type.startsWith('image/') && f.type !== 'image/heic' && f.type !== 'image/heif')
        .slice(0, 4),
    [detection.files],
  )

  const [thumbUrls, setThumbUrls] = useState<string[]>([])

  useEffect(() => {
    const urls = imagePreviewFiles.map((f) => URL.createObjectURL(f))
    setThumbUrls(urls)
    return () => {
      for (const u of urls) URL.revokeObjectURL(u)
    }
  }, [imagePreviewFiles])

  return (
    <div className="space-y-3.5">
      {/* Header + Thumbnails */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="inline-flex items-center gap-1 border border-[var(--pt-accent)] bg-[var(--pt-accent)] px-2 py-0.5 pt-mono text-[0.75rem] font-bold tracking-wider text-[var(--pt-accent-ink)] uppercase"
              style={{ borderRadius: 'var(--pt-radius-pill)' }}
            >
              <Zap className="h-3 w-3" />
              {detection.badge}
            </span>
            <span className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
              {copy.localZeroUpload}
            </span>
          </div>
          <h3 className="pt-display text-base font-bold text-[var(--pt-ink)]">
            {detection.title}
          </h3>
          <p className="truncate pt-mono text-xs text-[var(--pt-ink-muted)]">
            {detection.subtitle}
          </p>
        </div>

        {thumbUrls.length > 0 ? (
          <div className="flex shrink-0 -space-x-2">
            {thumbUrls.map((url, idx) => (
              <img
                key={url}
                src={url}
                alt={imagePreviewFiles[idx]?.name ?? 'preview'}
                className="h-12 w-12 border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] object-cover"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              />
            ))}
          </div>
        ) : (
          <div
            className="flex h-12 w-12 shrink-0 items-center justify-center border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-accent)]"
            style={{ borderRadius: 'var(--pt-radius-input)' }}
          >
            <FileText className="h-5 w-5" />
          </div>
        )}
      </div>

      {/* Action Buttons Grid */}
      <div className="grid gap-2 sm:grid-cols-2">
        {visibleActions.map((action, idx) => (
          <button
            key={`${action.route}-${action.toolId}`}
            type="button"
            onClick={() => onRunAction(action)}
            className={`group flex cursor-pointer items-center justify-between gap-2 border px-3.5 py-2.5 text-left transition-colors ${
              idx === 0
                ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] hover:opacity-92'
                : 'border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)] hover:border-[var(--pt-accent)] hover:text-[var(--pt-accent)]'
            }`}
            style={{ borderRadius: 'var(--pt-radius-btn)' }}
          >
            <span className="truncate text-sm font-semibold">{action.label}</span>
            <ArrowRight className="h-4 w-4 shrink-0 opacity-80 transition-transform group-hover:translate-x-0.5" />
          </button>
        ))}
      </div>
    </div>
  )
}
