import { useEffect, useState } from 'react'

const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'] as const

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => setReduced(mq.matches)
    sync()
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', sync)
      return () => mq.removeEventListener('change', sync)
    }
    return undefined
  }, [])

  return reduced
}

/**
 * Pure-CSS vertical digit odometer readout (inspired by mechanical roll-up counters).
 * - Anchors digit keys from the right so fractional/place-value columns stay stable across magnitude jumps.
 * - Exposes a clean `aria-label` so screen readers never read the 0..9 digit strips.
 * - Falls back to instant text rendering under `prefers-reduced-motion: reduce`.
 */
export function AnimatedMetricValue({
  text,
  className,
}: {
  text: string
  className?: string
}) {
  const reducedMotion = usePrefersReducedMotion()

  if (reducedMotion) {
    return <span className={className}>{text}</span>
  }

  const chars = Array.from(text)
  const totalLen = chars.length

  return (
    <span
      className={className}
      aria-label={text}
      style={{ fontVariantNumeric: 'tabular-nums' }}
    >
      <span aria-hidden="true" className="inline-flex items-baseline leading-none">
        {chars.map((ch, idx) => {
          const fromRight = totalLen - 1 - idx
          const isDigit = ch >= '0' && ch <= '9'
          if (!isDigit) {
            return (
              <span key={`sym-${fromRight}`} className="inline-block">
                {ch}
              </span>
            )
          }
          const digitVal = Number(ch)
          return (
            <span
              key={`dig-${fromRight}`}
              className="relative inline-block overflow-hidden align-baseline"
              style={{ height: '1.15em', lineHeight: '1.15em' }}
            >
              <span
                className="flex flex-col will-change-transform"
                style={{
                  transform: `translate3d(0, -${digitVal * 10}%, 0)`,
                  transition: 'transform 380ms cubic-bezier(0.22, 1, 0.36, 1)',
                }}
              >
                {DIGITS.map((d) => (
                  <span
                    key={d}
                    className="block text-center"
                    style={{ height: '1.15em', lineHeight: '1.15em' }}
                  >
                    {d}
                  </span>
                ))}
              </span>
            </span>
          )
        })}
      </span>
    </span>
  )
}
