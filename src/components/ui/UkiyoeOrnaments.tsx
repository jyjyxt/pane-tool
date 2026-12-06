import { useI18n } from '#/i18n/I18nProvider'

/**
 * PaneTool brand mark and sidebar stamp cluster.
 */

export function BrandCrest({ className = 'h-7 w-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <path d="M9 13.7L25 6.5V22.8L9 30V13.7Z" fill="#00D6A3" />
      <path d="M9 34.2L25 27V50.3L9 57.5V34.2Z" fill="#583BFF" />
      <path
        d="M28.8 6.5H37.5C47.6 6.5 55.5 13.5 55.5 22.5C55.5 31.3 49.8 36.15 40.8 40.2L28.8 45.6V33.9L37.8 29.85C41.4 28.23 43.8 26.2 43.8 22.8C43.8 19.7 40.8 17.5 36.8 17.5H28.8V6.5Z"
        fill="#FF4226"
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
