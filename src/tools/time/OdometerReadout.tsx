import { cn } from '#/components/ui/Primitives'
import { pad2 } from '#/tools/time/timeFormat'
import type { DialUnit } from '#/tools/time/TimerDialStage'

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const

function OdometerDigit({ digit }: { digit: number }) {
  const safeDigit = Number.isFinite(digit)
    ? Math.max(0, Math.min(9, Math.floor(digit)))
    : 0
  return (
    <span
      className="relative inline-block h-[1.12em] w-[0.64em] overflow-hidden align-top"
      aria-hidden="true"
    >
      <span
        className="pt-odometer-strip flex h-[11.2em] w-full flex-col"
        style={{ transform: `translate3d(0, ${-safeDigit * 10}%, 0)` }}
      >
        {DIGITS.map((d) => (
          <span
            key={d}
            className="flex h-[1.12em] w-full shrink-0 items-center justify-center leading-none"
          >
            {d}
          </span>
        ))}
      </span>
    </span>
  )
}

function OdometerPair({ value }: { value: number }) {
  const str = pad2(Math.max(0, Math.min(99, Math.floor(value))))
  const tens = Number(str[0]) || 0
  const ones = Number(str[1]) || 0
  return (
    <span className="inline-flex items-center">
      <OdometerDigit digit={tens} />
      <OdometerDigit digit={ones} />
    </span>
  )
}

export interface OdometerReadoutProps {
  displayMs: number
  alwaysHours: boolean
  activeUnit: DialUnit
  accentTone?: 'primary' | 'secondary'
  isFullscreen: boolean
  compact?: boolean
  finished: boolean
  running: boolean
  isSprint: boolean
  onSelectUnit: (unit: DialUnit) => void
  unitMinLabel: string
  unitSecLabel: string
  sprintBadgeLabel: string
}

/**
 * Mechanical rolling odometer readout with clickable Minutes / Seconds segments.
 * Tapping either segment focuses the rotary dial on that unit (preserving the other),
 * working seamlessly in both normal and pure fullscreen views.
 */
export function OdometerReadout({
  displayMs,
  alwaysHours,
  activeUnit,
  accentTone = 'primary',
  isFullscreen,
  compact = false,
  finished,
  running,
  isSprint,
  onSelectUnit,
  unitMinLabel,
  unitSecLabel,
  sprintBadgeLabel,
}: OdometerReadoutProps) {
  const isSecondary = accentTone === 'secondary'
  const totalSeconds = Math.max(0, Math.floor(displayMs / 1000))
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  const showHours = alwaysHours || hours > 0

  const spokenTime = showHours
    ? `${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)}`
    : `${pad2(minutes)}:${pad2(seconds)}`

  const segmentBtnBase =
    'group relative inline-flex cursor-pointer flex-col items-center rounded-[var(--pt-radius-input)] px-1.5 py-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pt-accent)]'

  return (
    <div className="flex flex-col items-center gap-1">
      <div
        className={cn(
          'pt-mono inline-flex items-center font-bold tracking-tight tabular-nums leading-none',
          isFullscreen
            ? 'text-[clamp(2.9rem,7.6vmin,5.8rem)]'
            : compact
              ? 'text-[2.1rem] sm:text-[2.55rem]'
              : 'text-[clamp(2.45rem,6.5vw,3.75rem)]',
          finished ? 'text-[var(--pt-danger)]' : 'text-[var(--pt-ink)]',
        )}
        aria-label={spokenTime}
      >
        {showHours && (
          <>
            <span className="inline-flex items-center px-1 opacity-85">
              <OdometerPair value={hours} />
            </span>
            <span
              className="mx-0.5 -translate-y-[0.06em] opacity-40"
              aria-hidden="true"
            >
              :
            </span>
          </>
        )}

        {/* Clickable Minutes Segment */}
        <button
          type="button"
          onClick={() => onSelectUnit('min')}
          aria-pressed={activeUnit === 'min'}
          aria-label={`${unitMinLabel}: ${pad2(minutes)}`}
          className={cn(
            segmentBtnBase,
            activeUnit === 'min'
              ? 'text-[var(--pt-ink)]'
              : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
            finished && 'text-[var(--pt-danger)]',
          )}
        >
          <OdometerPair value={minutes} />
          <span
            className={cn(
              'mt-1 h-[3px] w-7 rounded-full transition-all duration-200 sm:w-9',
              activeUnit === 'min'
                ? isSecondary
                  ? 'scale-x-100 bg-[var(--pt-accent-2)] opacity-100'
                  : 'scale-x-100 bg-[var(--pt-accent)] opacity-100'
                : 'scale-x-0 bg-[var(--pt-border)] opacity-0 group-hover:scale-x-75 group-hover:opacity-60',
            )}
          />
        </button>

        <span
          className={cn(
            'mx-0.5 -translate-y-[0.14em] transition-opacity duration-200',
            running ? 'opacity-50' : 'opacity-35',
          )}
          aria-hidden="true"
        >
          :
        </span>

        {/* Clickable Seconds Segment */}
        <button
          type="button"
          onClick={() => onSelectUnit('sec')}
          aria-pressed={activeUnit === 'sec'}
          aria-label={`${unitSecLabel}: ${pad2(seconds)}`}
          className={cn(
            segmentBtnBase,
            activeUnit === 'sec'
              ? 'text-[var(--pt-ink)]'
              : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
            finished && 'text-[var(--pt-danger)]',
          )}
        >
          <OdometerPair value={seconds} />
          <span
            className={cn(
              'mt-1 h-[3px] w-7 rounded-full transition-all duration-200 sm:w-9',
              activeUnit === 'sec'
                ? isSecondary
                  ? 'scale-x-100 bg-[var(--pt-accent-2)] opacity-100'
                  : 'scale-x-100 bg-[var(--pt-accent)] opacity-100'
                : 'scale-x-0 bg-[var(--pt-border)] opacity-0 group-hover:scale-x-75 group-hover:opacity-60',
            )}
          />
        </button>
      </div>

      {/* Subtle Final-60s Sprint indicator (shows softly during auto-zoomed last minute) */}
      {isSprint && running && !finished && (
        <span
          className={cn(
            'pt-mono rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wider',
            isSecondary
              ? 'border-[var(--pt-accent-2)]/40 bg-[var(--pt-surface-alt)] text-[var(--pt-accent-2)]'
              : 'border-[var(--pt-accent)]/40 bg-[var(--pt-accent-soft)] text-[var(--pt-accent)]',
          )}
        >
          {sprintBadgeLabel}
        </span>
      )}
    </div>
  )
}
