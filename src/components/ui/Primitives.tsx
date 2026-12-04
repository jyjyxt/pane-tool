import { Check, Copy } from 'lucide-react'
import { useState } from 'react'
import { useI18n } from '#/i18n/I18nProvider'
import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react'

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ')
}

export function ToolPanel({
  title,
  eyebrow,
  actions,
  children,
  className,
  dark = false,
}: {
  title?: string
  eyebrow?: string
  actions?: ReactNode
  children: ReactNode
  className?: string
  dark?: boolean
}) {
  return (
    <section
      className={cn(
        dark ? 'pt-panel-dark' : 'pt-panel',
        'p-4 sm:p-5',
        className,
      )}
    >
      {(title || eyebrow || actions) && (
        <div
          className={cn(
            'mb-3.5 flex flex-wrap items-start justify-between gap-2 pb-2.5',
            dark
              ? 'border-b border-white/20'
              : 'border-b border-[var(--pt-border-subtle)]',
          )}
        >
          <div>
            {eyebrow && (
              <div
                className={cn(
                  'pt-label mb-0.5',
                  dark && '!text-[var(--pt-surface-dark-muted)]',
                )}
              >
                {eyebrow}
              </div>
            )}
            {title && (
              <h3 className="pt-display text-lg font-bold leading-tight">
                {title}
              </h3>
            )}
          </div>
          {actions && <div className="flex items-center gap-2">{actions}</div>}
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
            <span className="text-[11px] text-[var(--pt-ink-muted)]">{hint}</span>
          )}
        </div>
        {actions}
      </div>
      {children}
    </div>
  )
}

export function ToolInput({
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn('pt-input px-3 py-2', className)} {...props} />
}

export function ToolTextarea({
  className,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn('pt-textarea resize-y px-3 py-2.5', className)}
      {...props}
    />
  )
}

export function ToolSelect({
  className,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={cn('pt-select px-3 py-2', className)} {...props} />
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
        onClick={() => onChange(!checked)}
        className={cn(
          'relative inline-flex h-5 w-9 shrink-0 items-center border border-[var(--pt-border)] transition-colors',
          checked ? 'bg-[var(--pt-accent)]' : 'bg-[var(--pt-surface-alt)]',
        )}
        style={{ borderRadius: 'var(--pt-radius-pill)' }}
      >
        <span
          className={cn(
            'inline-block h-3.5 w-3.5 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] transition-transform',
            checked ? 'translate-x-4' : 'translate-x-0.5',
          )}
          style={{ borderRadius: 'var(--pt-radius-pill)' }}
        />
      </button>
      <span>{label}</span>
    </label>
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
      className={cn(
        'relative border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] p-3 pt-mono text-xs leading-relaxed break-all whitespace-pre-wrap',
        className,
      )}
      style={{ borderRadius: 'var(--pt-radius-input)' }}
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
  value: string | number
  sub?: string
}) {
  return (
    <div
      className="border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-3 py-2.5"
      style={{ borderRadius: 'var(--pt-radius-input)' }}
    >
      <div className="pt-label">{label}</div>
      <div className="pt-mono mt-1 text-base font-bold text-[var(--pt-ink)]">
        {value}
      </div>
      {sub && (
        <div className="mt-0.5 text-[11px] text-[var(--pt-ink-muted)]">{sub}</div>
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
      className={cn(
        'inline-flex items-center gap-1 border px-2 py-0.5 pt-mono text-[11px] font-semibold uppercase tracking-wider',
        toneClass,
        className,
      )}
      style={{ borderRadius: 'var(--pt-radius-pill)' }}
    >
      {children}
    </span>
  )
}
