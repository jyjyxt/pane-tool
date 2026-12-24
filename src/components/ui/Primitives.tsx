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
  TextareaHTMLAttributes,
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
        'min-w-0 p-4 sm:p-5',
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
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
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
  value: string | number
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
