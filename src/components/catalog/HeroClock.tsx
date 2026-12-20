import { Link } from '@tanstack/react-router'
import { Check, Copy, Maximize2 } from 'lucide-react'
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import {
  formatClockParts,
  pad2,
  safeLoadStorage,
  safeSaveStorage,
} from '#/tools/time/timeFormat'

const CLOCK_24H_STORAGE_KEY = 'panetool:hero-clock-24h:v1'
const PC_MEDIA_QUERY = '(min-width: 1024px)'
const TICKS = Array.from({ length: 60 }, (_, index) => index)

interface HeroClockCopy {
  ariaLabel: string
  liveBadge: string
  toggleFormatTitle: (use24h: boolean) => string
  copyTimeTitle: string
  copiedLabel: string
  fullscreenTitle: string
  epochLabel: string
  formatDate: (date: Date) => string
}

const COPY: Record<LocaleId, HeroClockCopy> = {
  en: {
    ariaLabel: 'Live local precision clock',
    liveBadge: 'LIVE',
    toggleFormatTitle: (use24h) =>
      use24h ? 'Switch to 12-hour format' : 'Switch to 24-hour format',
    copyTimeTitle: 'Copy current timestamp',
    copiedLabel: 'COPIED',
    fullscreenTitle: 'Open Fullscreen Clock',
    epochLabel: 'EPOCH',
    formatDate: (date) => {
      const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'short' })
        .format(date)
        .toUpperCase()
      const month = new Intl.DateTimeFormat('en-US', { month: 'short' })
        .format(date)
        .toUpperCase()
      return `${weekday}, ${month} ${date.getDate()}, ${date.getFullYear()}`
    },
  },
  'zh-CN': {
    ariaLabel: '本地实时精确时钟',
    liveBadge: '实时',
    toggleFormatTitle: (use24h) =>
      use24h ? '切换为 12 小时制' : '切换为 24 小时制',
    copyTimeTitle: '复制当前时间',
    copiedLabel: '已复制',
    fullscreenTitle: '打开全屏时钟',
    epochLabel: 'EPOCH',
    formatDate: (date) => {
      const weekday = new Intl.DateTimeFormat('zh-CN', { weekday: 'short' }).format(
        date,
      )
      return `${date.getFullYear()}.${pad2(date.getMonth() + 1)}.${pad2(date.getDate())} · ${weekday}`
    },
  },
  ja: {
    ariaLabel: 'ローカルリアルタイム時計',
    liveBadge: 'LIVE',
    toggleFormatTitle: (use24h) =>
      use24h ? '12時間表記に切替' : '24時間表記に切替',
    copyTimeTitle: '現在時刻をコピー',
    copiedLabel: 'コピー済',
    fullscreenTitle: 'フルスクリーン時計を開く',
    epochLabel: 'EPOCH',
    formatDate: (date) => {
      const weekday = new Intl.DateTimeFormat('ja-JP', { weekday: 'short' }).format(
        date,
      )
      return `${date.getFullYear()}.${pad2(date.getMonth() + 1)}.${pad2(date.getDate())} (${weekday})`
    },
  },
}

function getUtcOffsetLabel(date: Date): string {
  const offsetMin = -date.getTimezoneOffset()
  const sign = offsetMin >= 0 ? '+' : '-'
  const abs = Math.abs(offsetMin)
  const hours = Math.floor(abs / 60)
  const minutes = abs % 60
  return minutes === 0
    ? `UTC${sign}${hours}`
    : `UTC${sign}${hours}:${pad2(minutes)}`
}

function formatCopyTimestamp(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())} ${pad2(date.getHours())}:${pad2(date.getMinutes())}:${pad2(date.getSeconds())}`
}

const RollingDigit = memo(function RollingDigit({
  value,
  ready,
}: {
  value: string
  ready: boolean
}) {
  return (
    <span className="pt-clock-digit-slot" aria-hidden="true">
      <span
        key={ready ? value : 'placeholder'}
        className={ready ? 'pt-clock-digit-value' : 'pt-clock-digit-placeholder'}
      >
        {value}
      </span>
    </span>
  )
})

/**
 * PC-only precision chronometer for the homepage above-the-fold hero.
 * Uses aligned second-boundary ticking, rolling per-digit transitions,
 * and a 60-tick precision seconds rail that adapts to all five visual themes.
 */
export function HeroClock() {
  const copy = useLocalizedCopy(COPY)
  const [now, setNow] = useState<Date | null>(null)
  const [use24h, setUse24h] = useState<boolean>(true)
  const [copied, setCopied] = useState<boolean>(false)
  const copyTimerRef = useRef<number | null>(null)

  useEffect(() => {
    setUse24h(safeLoadStorage<boolean>(CLOCK_24H_STORAGE_KEY, true))
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined') return

    const mediaQuery = window.matchMedia(PC_MEDIA_QUERY)
    let timeoutId: number | null = null

    const stopTimer = () => {
      if (timeoutId !== null) {
        window.clearTimeout(timeoutId)
        timeoutId = null
      }
    }

    const scheduleTick = () => {
      stopTimer()
      if (!mediaQuery.matches || document.visibilityState !== 'visible') return

      const current = new Date()
      setNow(current)

      // Align next tick tightly to the wall-clock second boundary
      const delay = 1000 - current.getMilliseconds() + 12
      timeoutId = window.setTimeout(scheduleTick, delay)
    }

    const handleVisibilityOrViewportChange = () => {
      if (mediaQuery.matches && document.visibilityState === 'visible') {
        scheduleTick()
      } else {
        stopTimer()
      }
    }

    handleVisibilityOrViewportChange()
    mediaQuery.addEventListener('change', handleVisibilityOrViewportChange)
    document.addEventListener('visibilitychange', handleVisibilityOrViewportChange)

    return () => {
      stopTimer()
      mediaQuery.removeEventListener('change', handleVisibilityOrViewportChange)
      document.removeEventListener(
        'visibilitychange',
        handleVisibilityOrViewportChange,
      )
    }
  }, [])

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current)
      }
    }
  }, [])

  const toggleFormat = useCallback(() => {
    setUse24h((prev) => {
      const next = !prev
      safeSaveStorage(CLOCK_24H_STORAGE_KEY, next)
      return next
    })
  }, [])

  const handleCopy = useCallback(() => {
    const target = now ?? new Date()
    const text = formatCopyTimestamp(target)
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(text).then(() => {
        setCopied(true)
        if (copyTimerRef.current !== null) {
          window.clearTimeout(copyTimerRef.current)
        }
        copyTimerRef.current = window.setTimeout(() => setCopied(false), 1600)
      })
    }
  }, [now])

  const parts = useMemo(() => {
    if (!now) {
      return {
        hours: '--',
        minutes: '--',
        seconds: '--',
        period: null as 'AM' | 'PM' | null,
        secondsNum: 0,
      }
    }
    return formatClockParts(now, use24h)
  }, [now, use24h])

  const timeZoneName = useMemo(() => {
    if (!now) return ''
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || ''
    } catch {
      return ''
    }
  }, [Boolean(now)])

  const utcOffset = now ? getUtcOffsetLabel(now) : 'UTC'
  const formattedDate = now ? copy.formatDate(now) : '----.--.--'
  const epochSeconds = now ? Math.floor(now.getTime() / 1000) : null
  const isReady = now !== null
  const currentSec = parts.secondsNum
  const colonDim = isReady && currentSec % 2 === 1
  const needlePercent = isReady ? (currentSec / 59) * 100 : 0

  return (
    <div
      className="pt-panel pt-hero-clock hidden p-3.5 lg:block"
      role="timer"
      aria-live="off"
      aria-label={copy.ariaLabel}
    >
      {/* Top Status Micro-Bar */}
      <div className="pt-clock-header flex items-center justify-between gap-2 pb-2">
        <div
          className="flex min-w-0 items-center gap-2 pt-mono text-[0.75rem] font-bold tracking-[0.14em] uppercase"
          title={timeZoneName ? `${utcOffset} · ${timeZoneName}` : utcOffset}
        >
          <span className="pt-clock-beacon" aria-hidden="true" />
          <span className="text-[var(--pt-accent)]">{copy.liveBadge}</span>
          <span className="text-[var(--pt-ink-muted)] opacity-60">/</span>
          <span className="truncate text-[var(--pt-ink-muted)]">
            {utcOffset}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={toggleFormat}
            title={copy.toggleFormatTitle(use24h)}
            className="pt-clock-action-btn cursor-pointer px-1.5 py-0.5 pt-mono text-[0.75rem] font-bold tracking-[0.08em] uppercase"
          >
            {use24h ? '24H' : '12H'}
          </button>

          <button
            type="button"
            onClick={handleCopy}
            title={copy.copyTimeTitle}
            aria-label={copy.copyTimeTitle}
            className="pt-clock-action-btn flex cursor-pointer items-center gap-1 px-1.5 py-0.5 pt-mono text-[0.75rem] font-semibold tracking-[0.06em] uppercase"
          >
            {copied ? (
              <>
                <Check className="h-3 w-3 text-[var(--pt-success)]" />
                <span className="text-[var(--pt-success)]">{copy.copiedLabel}</span>
              </>
            ) : (
              <Copy className="h-3 w-3" />
            )}
          </button>

          <Link
            to="/tools/$toolId"
            params={{ toolId: 'fullscreen-clock' }}
            title={copy.fullscreenTitle}
            aria-label={copy.fullscreenTitle}
            className="pt-clock-action-btn flex items-center justify-center p-1"
          >
            <Maximize2 className="h-3 w-3" />
          </Link>
        </div>
      </div>

      {/* Inlaid Precision Digital Readout + 60-Tick Seconds Rail */}
      <div className="pt-clock-screen mt-2.5 px-3 pt-2.5 pb-2.5">
        <div className="flex items-baseline justify-between gap-2">
          <div
            className="flex items-baseline pt-mono leading-none font-bold tracking-[-0.03em] tabular-nums"
            aria-label={
              isReady
                ? `${parts.hours}:${parts.minutes}:${parts.seconds}${parts.period ? ` ${parts.period}` : ''}`
                : undefined
            }
          >
            <span className="pt-clock-hm inline-flex items-baseline text-[32px] xl:text-[36px]">
              <RollingDigit value={parts.hours[0] ?? '-'} ready={isReady} />
              <RollingDigit value={parts.hours[1] ?? '-'} ready={isReady} />
            </span>

            <span
              className="pt-clock-colon mx-0.5 text-[26px] xl:text-[30px]"
              data-dim={colonDim ? 'true' : 'false'}
              aria-hidden="true"
            >
              :
            </span>

            <span className="pt-clock-hm inline-flex items-baseline text-[32px] xl:text-[36px]">
              <RollingDigit value={parts.minutes[0] ?? '-'} ready={isReady} />
              <RollingDigit value={parts.minutes[1] ?? '-'} ready={isReady} />
            </span>

            <span
              className="pt-clock-colon mx-0.5 text-[22px] xl:text-[24px]"
              data-dim={colonDim ? 'true' : 'false'}
              aria-hidden="true"
            >
              :
            </span>

            <span className="pt-clock-seconds-box ml-0.5 inline-flex items-baseline px-1.5 py-0.5 text-[26px] xl:text-[30px]">
              <RollingDigit value={parts.seconds[0] ?? '-'} ready={isReady} />
              <RollingDigit value={parts.seconds[1] ?? '-'} ready={isReady} />
            </span>
          </div>

          {parts.period && (
            <span className="pt-clock-period pt-mono text-[0.75rem] font-bold tracking-[0.14em] uppercase">
              {parts.period}
            </span>
          )}
        </div>

        {/* 60-Tick Precision Chronometer Seconds Scale */}
        <div
          className="relative mt-2.5 flex h-3.5 items-end justify-between"
          aria-hidden="true"
        >
          {TICKS.map((tick) => {
            const isMajor = tick % 5 === 0
            const isActive = isReady && tick === currentSec
            const isPassed = isReady && tick < currentSec
            return (
              <span
                key={tick}
                className="pt-clock-tick"
                data-major={isMajor ? 'true' : 'false'}
                data-passed={isPassed ? 'true' : 'false'}
                data-active={isActive ? 'true' : 'false'}
              />
            )
          })}
          {isReady && (
            <span
              className="pt-clock-needle"
              style={{ left: `${needlePercent}%` }}
            />
          )}
        </div>
      </div>

      {/* Bottom Date & Live Epoch Strip */}
      <div className="pt-clock-footer mt-2.5 flex items-center justify-between gap-2 pt-2 pt-mono text-[0.75rem] tracking-[0.08em]">
        <span className="truncate font-medium text-[var(--pt-ink-soft)]">
          {formattedDate}
        </span>
        <span className="shrink-0 tabular-nums text-[var(--pt-ink-muted)]">
          <span className="mr-1 opacity-65">{copy.epochLabel}</span>
          <span>{epochSeconds ?? '----------'}</span>
        </span>
      </div>
    </div>
  )
}
