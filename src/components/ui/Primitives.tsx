import { Check, Copy } from 'lucide-react'
import { useState } from 'react'
import { twMerge } from 'tailwind-merge'
import { useI18n } from '#/i18n/I18nProvider'
import { trackToolOutput } from '#/lib/analytics'
import type {
  ButtonHTMLAttributes,
  ComponentProps,
  ReactNode,
  SelectHTMLAttributes,
} from 'react'

export function cn(...classes: Array<string | false | null | undefined>): string {
  return twMerge(classes)
}

export function ToolPanel({
  title,
  eyebrow,
  actions,
  children,
  className,
  dark = false,
  headingLevel = 'h2',
}: {
  title?: string
  eyebrow?: string
  actions?: ReactNode
  children: ReactNode
  className?: string
  dark?: boolean
  headingLevel?: 'h1' | 'h2' | 'h3'
}) {
  const Heading = headingLevel

  return (
    <section
      className={cn(
        dark ? 'pt-panel-dark' : 'pt-panel',
        'min-w-0 px-3 py-3.5 sm:p-5',
        className,
      )}
    >
      {(title || eyebrow || actions) && (
        <div
          className={cn(
            'mb-3.5 flex flex-wrap items-start justify-between gap-2 pb-2.5',
            dark ? 'border-b border-white/25' : 'pt-panel-header',
          )}
        >
          <div className="min-w-0">
            {eyebrow && (
              <div
                className={cn(
                  'pt-label mb-0.5',
                  dark && 'text-[var(--pt-surface-dark-muted)]',
                )}
              >
                {eyebrow}
              </div>
            )}
            {title && (
              <Heading className="pt-display text-lg font-bold leading-tight">
                {title}
              </Heading>
            )}
          </div>
          {actions && (
            <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">
              {actions}
            </div>
          )}
        </div>
      )}
      {children}
    </section>
  )
}

export function ToolButton({
  variant = 'primary',
  size = 'md',
  className,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost'
  size?: 'sm' | 'md'
}) {
  return (
    <button
      type="button"
      className={cn(
        'inline-flex cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-45',
        variant === 'primary' && 'pt-btn-primary',
        variant === 'secondary' && 'pt-btn-secondary',
        variant === 'ghost' && 'pt-btn-ghost',
        size === 'sm' ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-xs',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  )
}

export function CopyButton({
  value,
  label,
  size = 'sm',
  className,
}: {
  value: string
  label?: string
  size?: 'sm' | 'md'
  className?: string
}) {
  const { messages } = useI18n()
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    if (!value) return
    try {
      await navigator.clipboard.writeText(value)
      trackToolOutput('copy')
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1600)
    } catch {
      // fallback
    }
  }

  return (
    <ToolButton
      variant={copied ? 'primary' : 'ghost'}
      size={size}
      onClick={handleCopy}
      disabled={!value}
      className={className}
      title={messages.common.copyTitle}
    >
      {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      <span>{copied ? messages.common.copied : (label ?? messages.common.copy)}</span>
    </ToolButton>
  )
}

export function ToolField({
  label,
  hint,
  actions,
  children,
  className,
}: {
  label: string
  hint?: string
  actions?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-baseline gap-2">
          <span className="pt-label">{label}</span>
          {hint && (
            <span className="text-xs text-[var(--pt-ink-muted)]">{hint}</span>
          )}
        </div>
        {actions}
      </div>
      {children}
    </div>
  )
}

export function ToolInput({
  size = 'md',
  className,
  ...props
}: Omit<ComponentProps<'input'>, 'size'> & {
  size?: 'sm' | 'md'
}) {
  return (
    <input
      className={cn(
        'pt-input',
        size === 'sm' ? 'px-2.5 py-1.5 text-xs' : 'px-3 py-2',
        className,
      )}
      {...props}
    />
  )
}

export function ToolTextarea({
  className,
  ...props
}: ComponentProps<'textarea'>) {
  return (
    <textarea
      className={cn('pt-textarea resize-y px-3 py-2.5', className)}
      {...props}
    />
  )
}

export function ToolSelect({
  size = 'md',
  className,
  ...props
}: Omit<SelectHTMLAttributes<HTMLSelectElement>, 'size'> & {
  size?: 'sm' | 'md'
}) {
  return (
    <select
      className={cn(
        'pt-select',
        size === 'sm' ? 'px-2.5 py-1.5 text-xs' : 'px-3 py-2',
        className,
      )}
      {...props}
    />
  )
}

export function ToolToggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean
  onChange: (next: boolean) => void
  label: string
}) {
  return (
    <label className="inline-flex cursor-pointer select-none items-center gap-2 text-xs font-medium text-[var(--pt-ink)]">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        data-checked={checked ? 'true' : 'false'}
        onClick={() => onChange(!checked)}
        className={cn(
          'pt-toggle-track relative inline-flex h-5 w-9 shrink-0 items-center transition-colors',
          checked ? 'bg-[var(--pt-accent)]' : 'bg-[var(--pt-surface-alt)]',
        )}
      >
        <span
          className={cn(
            'pt-toggle-thumb inline-block h-3.5 w-3.5 bg-[var(--pt-surface-elevated)] transition-transform',
            checked ? 'translate-x-4' : 'translate-x-0.5',
          )}
        />
      </button>
      <span>{label}</span>
    </label>
  )
}

export function ToolRange({
  value,
  min = 0,
  max = 100,
  step = 1,
  origin,
  onChange,
  onValueChange,
  onReset,
  onDoubleClick,
  disabled,
  className,
  ...props
}: Omit<ComponentProps<'input'>, 'type' | 'value' | 'min' | 'max' | 'step'> & {
  value: number
  min?: number
  max?: number
  step?: number
  origin?: number
  onValueChange?: (next: number) => void
  onReset?: () => void
}) {
  const span = max - min
  const toRatio = (n: number) =>
    span > 0 && Number.isFinite(n)
      ? Math.min(1, Math.max(0, (n - min) / span))
      : 0

  const ratio = toRatio(value)
  const hasOrigin = origin !== undefined && Number.isFinite(origin)
  const originRatio = hasOrigin ? toRatio(origin) : 0
  const startRatio = hasOrigin ? Math.min(originRatio, ratio) : 0
  const endRatio = hasOrigin ? Math.max(originRatio, ratio) : ratio
  const showOriginTick = hasOrigin && originRatio > 0.02 && originRatio < 0.98
  const isShifted = hasOrigin && value !== origin

  const fillStyle = hasOrigin
    ? {
        left: `calc(8px + (100% - 16px) * ${startRatio})`,
        width: `calc((100% - 16px) * ${endRatio - startRatio})`,
      }
    : {
        left: 0,
        width:
          endRatio > 0 ? `calc(8px + (100% - 16px) * ${endRatio})` : '0px',
      }

  return (
    <div className={cn('pt-range', disabled && 'opacity-45', className)}>
      <div aria-hidden="true" className="pt-range-track">
        <div className="pt-range-fill" style={fillStyle} />
        {showOriginTick && (
          <div
            className="pt-range-origin"
            data-shifted={isShifted ? 'true' : 'false'}
            style={{ left: `calc(8px + (100% - 16px) * ${originRatio})` }}
          />
        )}
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(e) => {
          onChange?.(e)
          onValueChange?.(Number(e.target.value))
        }}
        onDoubleClick={(e) => {
          onDoubleClick?.(e)
          if (!disabled) onReset?.()
        }}
        className="pt-range-input"
        {...props}
      />
    </div>
  )
}

export function CodeOutput({
  value,
  placeholder,
  copyable = true,
  className,
}: {
  value: string
  placeholder?: string
  copyable?: boolean
  className?: string
}) {
  const { messages } = useI18n()
  const resolvedPlaceholder = placeholder ?? messages.common.outputPlaceholder
  return (
    <div
      data-pt-primary-output="true"
      data-pt-output-value={value}
      className={cn(
        'pt-code-output relative p-3 pt-mono text-xs leading-relaxed break-all whitespace-pre-wrap',
        className,
      )}
    >
      {copyable && value && (
        <div className="float-right mb-1 ml-2">
          <CopyButton value={value} />
        </div>
      )}
      {value ? (
        <span className="text-[var(--pt-ink)]">{value}</span>
      ) : (
        <span className="text-[var(--pt-ink-muted)] italic">{resolvedPlaceholder}</span>
      )}
    </div>
  )
}

export function StatTile({
  label,
  value,
  sub,
}: {
  label: string
  value: ReactNode
  sub?: string
}) {
  return (
    <div className="pt-stat-tile px-3 py-2.5">
      <div className="pt-label">{label}</div>
      <div className="pt-stat-value pt-mono mt-1 text-base font-bold text-[var(--pt-ink)]">
        {value}
      </div>
      {sub && (
        <div className="mt-0.5 text-xs text-[var(--pt-ink-muted)]">{sub}</div>
      )}
    </div>
  )
}

export function ToolBadge({
  children,
  tone = 'neutral',
  className,
}: {
  children: ReactNode
  tone?: 'neutral' | 'accent' | 'accent2' | 'success' | 'danger'
  className?: string
}) {
  const toneClass = {
    neutral: 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)]',
    accent: 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]',
    accent2: 'border-[var(--pt-accent-2)] bg-[var(--pt-accent-2)] text-[var(--pt-accent-2-ink)]',
    success: 'border-[var(--pt-success)] bg-[var(--pt-success)] text-[#f5f2ea]',
    danger: 'border-[var(--pt-danger)] bg-[var(--pt-danger)] text-[#f5f2ea]',
  }[tone]

  return (
    <span
      data-tone={tone}
      className={cn(
        'pt-badge inline-flex items-center gap-1 border px-2 py-0.5 pt-mono text-xs font-semibold uppercase tracking-wider',
        toneClass,
        className,
      )}
    >
      {children}
    </span>
  )
}

export function ToolStageSkeleton({
  compact = false,
  className,
}: {
  compact?: boolean
  className?: string
}) {
  return (
    <div
      role="status"
      aria-busy="true"
      className={cn(
        'pt-panel flex min-h-[240px] flex-col p-4 sm:p-5',
        className,
      )}
    >
      <div
        aria-hidden="true"
        className="pt-skeleton-delayed flex flex-1 flex-col gap-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] pb-3">
          <div className="flex items-center gap-2">
            <div className="pt-skeleton-pill h-7 w-20" />
            <div className="pt-skeleton-pill h-7 w-16" />
            {!compact && (
              <div className="pt-skeleton-pill hidden h-7 w-16 sm:block" />
            )}
          </div>
          <div className="pt-skeleton-pill h-7 w-24" />
        </div>

        <div
          className={cn(
            'grid max-h-[420px] flex-1 gap-4',
            compact ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2',
          )}
        >
          <div className="flex flex-col gap-2">
            <div className="pt-skeleton-line h-2.5 w-20" />
            <div className="pt-skeleton-bone flex min-h-[136px] flex-1 flex-col gap-2.5 p-3.5">
              <div className="pt-skeleton-line h-2.5 w-3/4" />
              <div className="pt-skeleton-line h-2.5 w-1/2" />
              <div className="pt-skeleton-line h-2.5 w-2/3" />
            </div>
          </div>

          {!compact && (
            <div className="flex flex-col gap-2">
              <div className="pt-skeleton-line h-2.5 w-24" />
              <div className="pt-skeleton-bone flex min-h-[136px] flex-1 flex-col gap-2.5 p-3.5">
                <div className="pt-skeleton-line h-2.5 w-5/6" />
                <div className="pt-skeleton-line h-2.5 w-2/3" />
                <div className="pt-skeleton-line h-2.5 w-3/5" />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
