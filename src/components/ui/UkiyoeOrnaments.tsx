import { useI18n } from '#/i18n/I18nProvider'

/**
 * Theme-adaptive crest emblem and sidebar stamp cluster.
 * Colors and geometry derive strictly from CSS custom properties and theme stylesheets.
 */

export function BrandCrest({ className = 'h-11 w-11' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <circle
        cx="32"
        cy="18"
        r="11"
        style={{ fill: 'var(--pt-accent-2)', stroke: 'var(--pt-sidebar-bg)' }}
        strokeWidth="1.5"
      />
      <circle
        cx="32"
        cy="46"
        r="11"
        style={{ fill: 'var(--pt-accent-2)', stroke: 'var(--pt-sidebar-bg)' }}
        strokeWidth="1.5"
      />
      <circle
        cx="18"
        cy="32"
        r="11"
        style={{ fill: 'var(--pt-accent-2)', stroke: 'var(--pt-sidebar-bg)' }}
        strokeWidth="1.5"
      />
      <circle
        cx="46"
        cy="32"
        r="11"
        style={{ fill: 'var(--pt-accent-2)', stroke: 'var(--pt-sidebar-bg)' }}
        strokeWidth="1.5"
      />
      <circle
        cx="32"
        cy="32"
        r="7.5"
        style={{ fill: 'var(--pt-surface-elevated)', stroke: 'var(--pt-accent-2)' }}
        strokeWidth="1.8"
      />
      <circle cx="32" cy="32" r="3" style={{ fill: 'var(--pt-accent)' }} />
      <circle
        cx="32"
        cy="32"
        r="27"
        style={{ stroke: 'var(--pt-ink)' }}
        strokeWidth="1.1"
        strokeDasharray="3 3"
        opacity="0.4"
      />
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
