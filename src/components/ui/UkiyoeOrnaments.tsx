import { useI18n } from '#/i18n/I18nProvider'

/**
 * Theme-adaptive crest emblem and sidebar stamp cluster.
 * Colors and geometry derive strictly from CSS custom properties and theme stylesheets.
 */

export function BrandCrest({ className = 'h-7 w-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
      {/* Subtle outer registration ring */}
      <circle
        cx="24"
        cy="24"
        r="21.5"
        style={{ stroke: 'var(--pt-border-subtle)' }}
        strokeWidth="1"
      />
      {/* Four precision pane-petals */}
      <circle
        cx="24"
        cy="13.5"
        r="7.2"
        style={{ fill: 'var(--pt-accent-2)', stroke: 'var(--pt-surface-elevated)' }}
        strokeWidth="1.5"
      />
      <circle
        cx="24"
        cy="34.5"
        r="7.2"
        style={{ fill: 'var(--pt-accent-2)', stroke: 'var(--pt-surface-elevated)' }}
        strokeWidth="1.5"
      />
      <circle
        cx="13.5"
        cy="24"
        r="7.2"
        style={{ fill: 'var(--pt-accent-2)', stroke: 'var(--pt-surface-elevated)' }}
        strokeWidth="1.5"
      />
      <circle
        cx="34.5"
        cy="24"
        r="7.2"
        style={{ fill: 'var(--pt-accent-2)', stroke: 'var(--pt-surface-elevated)' }}
        strokeWidth="1.5"
      />
      {/* Center aperture & vermilion/accent seal core */}
      <circle
        cx="24"
        cy="24"
        r="5.6"
        style={{ fill: 'var(--pt-surface-elevated)', stroke: 'var(--pt-accent-2)' }}
        strokeWidth="1.6"
      />
      <circle cx="24" cy="24" r="2.6" style={{ fill: 'var(--pt-accent)' }} />
    </svg>
  )
}

export function SidebarStampCluster() {
  const { messages } = useI18n()
  return (
    <div className="flex flex-col items-start gap-2.5 select-none">
      <div className="flex items-center gap-2.5">
        <div className="pt-stamp-rect">版工坊印</div>
        <div className="pt-stamp-circle">
          <span>
            版元
            <br />
            工匠
          </span>
        </div>
      </div>
      <div className="pt-stamp-pill inline-flex items-center gap-1.5 px-2 py-0.5 text-[10px] font-bold tracking-widest opacity-85">
        <span>極印</span>
        <span className="text-[9px] opacity-75">{messages.brand.localBadge}</span>
      </div>
    </div>
  )
}
