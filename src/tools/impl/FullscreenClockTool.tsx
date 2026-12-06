import { Maximize2, Minimize2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolToggle,
  cn,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { formatClockParts, isTypingTarget, pad2 } from '#/tools/time/timeFormat'
import { useFullscreenStage, useWakeLock } from '#/tools/time/useFullscreenWakeLock'

type ClockStyle = 'flip' | 'digital' | 'editorial' | 'analog'
type ScaleSize = 'compact' | 'large' | 'giant'

const COPY: Record<
  LocaleId,
  {
    dateLocale: string
    stageEyebrow: string
    stageTitle: string
    settingsEyebrow: string
    settingsTitle: string
    styleLabel: string
    styles: Record<ClockStyle, string>
    scaleLabel: string
    scales: Record<ScaleSize, string>
    use24h: string
    showSeconds: string
    showDate: string
    showTimezone: string
    blinkColon: string
    keepAwake: string
    wakeActive: string
    captionLabel: string
    captionPlaceholder: string
    fullscreen: string
    exitFullscreen: string
    shortcutsHint: string
    dayOfYear: (day: number, week: number) => string
  }
> = {
  en: {
    dateLocale: 'en-US',
    stageEyebrow: 'Live Display',
    stageTitle: 'Fullscreen Clock Stage',
    settingsEyebrow: 'Appearance & Display',
    settingsTitle: 'Clock Style & Options',
    styleLabel: 'Face Style',
    styles: {
      flip: 'Flip Card',
      digital: 'Digital Mono',
      editorial: 'Editorial Display',
      analog: 'Analog Dial',
    },
    scaleLabel: 'Clock Size',
    scales: {
      compact: 'Standard',
      large: 'Large',
      giant: 'Giant',
    },
    use24h: '24-hour clock',
    showSeconds: 'Show seconds',
    showDate: 'Show date & weekday',
    showTimezone: 'Show timezone & week #',
    blinkColon: 'Pulse colon separator',
    keepAwake: 'Keep screen awake (Wake Lock)',
    wakeActive: 'Screen Awake',
    captionLabel: 'Optional Banner / Room Label',
    captionPlaceholder: 'e.g. Deep Work · Exam Hall · Studio Desk',
    fullscreen: 'Enter Fullscreen',
    exitFullscreen: 'Exit Fullscreen',
    shortcutsHint: 'Press F to toggle fullscreen · Esc to exit · Alt+T / Alt+D to switch theme & dark mode',
    dayOfYear: (day, week) => `Day ${day} · Week ${week}`,
  },
  'zh-CN': {
    dateLocale: 'zh-CN',
    stageEyebrow: '实时大屏',
    stageTitle: '全屏时钟预览',
    settingsEyebrow: '样式与显示',
    settingsTitle: '时钟风格与选项',
    styleLabel: '表盘风格',
    styles: {
      flip: '翻页时钟',
      digital: '数字等宽',
      editorial: '主题衬线',
      analog: '指针表盘',
    },
    scaleLabel: '字号比例',
    scales: {
      compact: '标准',
      large: '大号',
      giant: '超大屏',
    },
    use24h: '24 小时制',
    showSeconds: '显示秒数',
    showDate: '显示日期与星期',
    showTimezone: '显示时区与周数',
    blinkColon: '冒号按秒律动',
    keepAwake: '防熄屏（保持屏幕常亮）',
    wakeActive: '防熄屏生效中',
    captionLabel: '自定义顶部标语 / 场景标签',
    captionPlaceholder: '例如：专注自习中 · 考场计时 · 桌面时钟',
    fullscreen: '进入全屏',
    exitFullscreen: '退出全屏',
    shortcutsHint: '快捷键：F 全屏切换 · Esc 退出 · Alt+T / Alt+D 在全屏中直接切换三套主题与深浅色',
    dayOfYear: (day, week) => `年内第 ${day} 天 · 第 ${week} 周`,
  },
  ja: {
    dateLocale: 'ja-JP',
    stageEyebrow: 'ライブ表示',
    stageTitle: 'フルスクリーン時計',
    settingsEyebrow: 'デザイン・表示設定',
    settingsTitle: '時計スタイルとオプション',
    styleLabel: '時計スタイル',
    styles: {
      flip: 'フリップ時計',
      digital: 'デジタル等幅',
      editorial: 'テーマ書体',
      analog: 'アナログ文字盤',
    },
    scaleLabel: '表示サイズ',
    scales: {
      compact: '標準',
      large: '大',
      giant: '特大',
    },
    use24h: '24時間表記',
    showSeconds: '秒を表示',
    showDate: '日付・曜日を表示',
    showTimezone: 'タイムゾーン・週番号を表示',
    blinkColon: 'コロンを秒ごとに点滅',
    keepAwake: '画面スリープを防止',
    wakeActive: 'スリープ防止中',
    captionLabel: '任意のキャプション／見出し',
    captionPlaceholder: '例：集中タイム・自習室・デスクトップ時計',
    fullscreen: '全画面表示',
    exitFullscreen: '全画面終了',
    shortcutsHint: 'Fキーで全画面切替 · Escで終了 · Alt+T / Alt+Dでテーマとダークモードを即切替',
    dayOfYear: (day, week) => `年間 ${day} 日目 · 第 ${week} 週`,
  },
}

function getIsoWeekAndDayOfYear(date: Date): { dayOfYear: number; isoWeek: number } {
  const startOfYear = new Date(date.getFullYear(), 0, 1)
  const dayOfYear = Math.floor((date.getTime() - startOfYear.getTime()) / 86400000) + 1
  const utc = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()))
  const dayNum = utc.getUTCDay() || 7
  utc.setUTCDate(utc.getUTCDate() + 4 - dayNum)
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1))
  const isoWeek = Math.ceil(((utc.getTime() - yearStart.getTime()) / 86400000 + 1) / 7)
  return { dayOfYear, isoWeek }
}

function FlipUnit({
  value,
  subLabel,
  isFullscreen,
  scale,
}: {
  value: string
  subLabel?: string | null
  isFullscreen: boolean
  scale: ScaleSize
}) {
  const sizeClass = isFullscreen
    ? scale === 'giant'
      ? 'h-[clamp(8rem,24vw,18rem)] w-[clamp(7rem,22vw,16rem)] text-[clamp(4.2rem,14vw,11rem)]'
      : scale === 'large'
        ? 'h-[clamp(7rem,20vw,14rem)] w-[clamp(6.4rem,18vw,13rem)] text-[clamp(3.6rem,11vw,8.5rem)]'
        : 'h-[clamp(6rem,15vw,11rem)] w-[clamp(5.5rem,14vw,10rem)] text-[clamp(3rem,8vw,6.2rem)]'
    : scale === 'giant'
      ? 'h-32 w-28 sm:h-40 sm:w-36 text-6xl sm:text-7xl'
      : scale === 'large'
        ? 'h-28 w-24 sm:h-36 sm:w-32 text-5xl sm:text-6xl'
        : 'h-24 w-20 sm:h-28 sm:w-24 text-4xl sm:text-5xl'

  return (
    <div
      className={cn(
        'relative flex items-center justify-center overflow-hidden border-2 border-[var(--pt-border-strong)] bg-[var(--pt-surface-elevated)] pt-mono font-bold tabular-nums text-[var(--pt-ink)] shadow-sm',
        sizeClass,
      )}
      style={{ borderRadius: 'var(--pt-radius-card)' }}
    >
      {/* Top subtle shade */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-[var(--pt-ink)] opacity-[0.04]"
      />
      {/* Classic Split-Flap Center Seam */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-1/2 z-10 h-[2px] -translate-y-1/2 bg-[var(--pt-border)] opacity-70"
      />
      <span className="relative z-0 leading-none">{value}</span>
      {subLabel && (
        <span className="absolute bottom-2 left-2.5 z-20 pt-mono text-[11px] font-bold tracking-widest text-[var(--pt-accent)] sm:text-xs">
          {subLabel}
        </span>
      )}
    </div>
  )
}

function AnalogFace({
  date,
  showSeconds,
  isFullscreen,
}: {
  date: Date
  showSeconds: boolean
  isFullscreen: boolean
}) {
  const s = date.getSeconds()
  const m = date.getMinutes() + s / 60
  const h = (date.getHours() % 12) + m / 60

  const hourAngle = h * 30
  const minAngle = m * 6
  const secAngle = s * 6

  return (
    <svg
      viewBox="0 0 240 240"
      className={cn(
        'select-none',
        isFullscreen ? 'h-[min(62vh,520px)] w-[min(62vh,520px)]' : 'h-64 w-64 sm:h-72 sm:w-72',
      )}
      role="img"
      aria-label={`${pad2(date.getHours())}:${pad2(date.getMinutes())}`}
    >
      <circle
        cx="120"
        cy="120"
        r="112"
        fill="var(--pt-surface-elevated)"
        stroke="var(--pt-border-strong)"
        strokeWidth="3"
      />
      <circle
        cx="120"
        cy="120"
        r="104"
        fill="none"
        stroke="var(--pt-border-subtle)"
        strokeWidth="1"
      />
      {Array.from({ length: 60 }, (_, i) => {
        const major = i % 5 === 0
        const angle = (i * 6 * Math.PI) / 180
        const r1 = major ? 88 : 96
        const r2 = 102
        const x1 = 120 + r1 * Math.sin(angle)
        const y1 = 120 - r1 * Math.cos(angle)
        const x2 = 120 + r2 * Math.sin(angle)
        const y2 = 120 - r2 * Math.cos(angle)
        return (
          <line
            key={i}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke={major ? 'var(--pt-ink)' : 'var(--pt-ink-muted)'}
            strokeWidth={major ? 2.6 : 1}
            strokeLinecap="square"
          />
        )
      })}
      {/* Hour Hand */}
      <line
        x1="120"
        y1="120"
        x2="120"
        y2="62"
        stroke="var(--pt-ink)"
        strokeWidth="5"
        strokeLinecap="round"
        transform={`rotate(${hourAngle} 120 120)`}
      />
      {/* Minute Hand */}
      <line
        x1="120"
        y1="120"
        x2="120"
        y2="38"
        stroke="var(--pt-ink)"
        strokeWidth="3.2"
        strokeLinecap="round"
        transform={`rotate(${minAngle} 120 120)`}
      />
      {/* Second Hand */}
      {showSeconds && (
        <g transform={`rotate(${secAngle} 120 120)`}>
          <line
            x1="120"
            y1="138"
            x2="120"
            y2="28"
            stroke="var(--pt-accent)"
            strokeWidth="1.8"
          />
        </g>
      )}
      <circle cx="120" cy="120" r="5" fill="var(--pt-accent)" />
    </svg>
  )
}

export function FullscreenClockTool() {
  const copy = useLocalizedCopy(COPY)
  const stageRef = useRef<HTMLDivElement>(null)

  const [now, setNow] = useState<Date | null>(null)
  const [style, setStyle] = useState<ClockStyle>('flip')
  const [scale, setScale] = useState<ScaleSize>('large')
  const [use24h, setUse24h] = useState(true)
  const [showSeconds, setShowSeconds] = useState(true)
  const [showDate, setShowDate] = useState(true)
  const [showTimezone, setShowTimezone] = useState(true)
  const [blinkColon, setBlinkColon] = useState(false)
  const [keepAwake, setKeepAwake] = useState(true)
  const [caption, setCaption] = useState('')
  const [controlsVisible, setControlsVisible] = useState(true)

  const fullscreen = useFullscreenStage(stageRef)
  const wakeLock = useWakeLock(keepAwake && fullscreen.isFullscreen)

  // Client-only live ticker to avoid SSR hydration mismatch
  useEffect(() => {
    setNow(new Date())
    const id = window.setInterval(() => {
      setNow(new Date())
    }, 250)
    return () => window.clearInterval(id)
  }, [])

  // Auto-hide fullscreen HUD when pointer is idle
  useEffect(() => {
    if (!fullscreen.isFullscreen) {
      setControlsVisible(true)
      return
    }
    let timer = window.setTimeout(() => setControlsVisible(false), 2600)
    const wakeHud = () => {
      setControlsVisible(true)
      window.clearTimeout(timer)
      timer = window.setTimeout(() => setControlsVisible(false), 2600)
    }
    window.addEventListener('mousemove', wakeHud)
    window.addEventListener('touchstart', wakeHud)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('mousemove', wakeHud)
      window.removeEventListener('touchstart', wakeHud)
    }
  }, [fullscreen.isFullscreen])

  // Keyboard F to toggle fullscreen
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target) || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key.toLowerCase() === 'f') {
        e.preventDefault()
        fullscreen.toggle()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [fullscreen])

  const parts = useMemo(
    () => (now ? formatClockParts(now, use24h) : null),
    [now, use24h],
  )

  const dateLine = useMemo(() => {
    if (!now) return ''
    return new Intl.DateTimeFormat(copy.dateLocale, {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      weekday: 'long',
    }).format(now)
  }, [now, copy.dateLocale])

  const tzInfo = useMemo(() => {
    if (!now) return { tz: '', summary: '' }
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Local'
    const { dayOfYear, isoWeek } = getIsoWeekAndDayOfYear(now)
    return { tz, summary: copy.dayOfYear(dayOfYear, isoWeek) }
  }, [now, copy])

  const colonOpacity =
    blinkColon && parts && parts.secondsNum % 2 === 1 ? 'opacity-25' : 'opacity-100'

  const digitalSizeClass = fullscreen.isFullscreen
    ? scale === 'giant'
      ? 'text-[clamp(4.5rem,18vw,15rem)]'
      : scale === 'large'
        ? 'text-[clamp(3.8rem,14vw,11.5rem)]'
        : 'text-[clamp(3rem,10vw,8rem)]'
    : scale === 'giant'
      ? 'text-[clamp(3.2rem,9.5vw,6.4rem)]'
      : scale === 'large'
        ? 'text-[clamp(2.8rem,8vw,5.2rem)]'
        : 'text-[clamp(2.2rem,6vw,4rem)]'

  return (
    <div className="space-y-4">
      {/* Live Clock Stage */}
      <div
        ref={stageRef}
        className={cn(
          fullscreen.isFullscreen
            ? 'fixed inset-0 z-50 flex flex-col items-center justify-center bg-[var(--pt-bg)] p-6 sm:p-12'
            : '',
        )}
      >
        {/* Fullscreen Floating Top HUD */}
        {fullscreen.isFullscreen && (
          <div
            className={cn(
              'fixed inset-x-0 top-5 z-20 flex flex-wrap items-center justify-center gap-2 px-4 transition-opacity duration-300',
              controlsVisible ? 'opacity-100' : 'pointer-events-none opacity-0',
            )}
          >
            <div className="pt-panel flex flex-wrap items-center gap-1.5 px-3 py-1.5">
              {(['flip', 'digital', 'editorial', 'analog'] as ClockStyle[]).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStyle(s)}
                  data-active={style === s ? 'true' : 'false'}
                  className="pt-tab px-2.5 py-1 text-xs"
                >
                  {copy.styles[s]}
                </button>
              ))}
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => setUse24h((v) => !v)}
              >
                {use24h ? '24H' : '12H'}
              </ToolButton>
              <ToolButton
                variant="primary"
                size="sm"
                onClick={() => void fullscreen.exit()}
              >
                <Minimize2 className="h-3.5 w-3.5" />
                <span>{copy.exitFullscreen}</span>
              </ToolButton>
            </div>
          </div>
        )}

        <div
          className={cn(
            fullscreen.isFullscreen
              ? 'flex w-full max-w-6xl flex-col items-center justify-center text-center'
              : 'pt-panel p-5 sm:p-8',
          )}
        >
          {!fullscreen.isFullscreen && (
            <div className="pt-panel-header mb-5 flex flex-wrap items-center justify-between gap-2 pb-3">
              <div>
                <div className="pt-label">{copy.stageEyebrow}</div>
                <h2 className="pt-display text-lg font-bold">{copy.stageTitle}</h2>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {wakeLock.active && (
                  <ToolBadge tone="success">{copy.wakeActive}</ToolBadge>
                )}
                <ToolButton variant="primary" size="sm" onClick={fullscreen.toggle}>
                  <Maximize2 className="h-3.5 w-3.5" />
                  <span>{copy.fullscreen}</span>
                </ToolButton>
              </div>
            </div>
          )}

          {/* Optional Room / Banner Caption */}
          {caption.trim() && (
            <div
              className={cn(
                'pt-label mb-4 text-center tracking-[0.22em] text-[var(--pt-accent)]',
                fullscreen.isFullscreen && 'mb-6 text-sm sm:text-base',
              )}
            >
              {caption.trim()}
            </div>
          )}

          {/* Clock Face */}
          <div className="flex min-h-[190px] w-full flex-col items-center justify-center py-4 sm:py-6">
            {!parts || !now ? (
              <div className="pt-mono text-3xl text-[var(--pt-ink-muted)]">--:--:--</div>
            ) : style === 'flip' ? (
              <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-4">
                <FlipUnit
                  value={parts.hours}
                  subLabel={parts.period}
                  isFullscreen={fullscreen.isFullscreen}
                  scale={scale}
                />
                <span
                  className={cn(
                    'pt-mono text-4xl font-bold text-[var(--pt-ink-muted)] transition-opacity sm:text-6xl',
                    colonOpacity,
                  )}
                >
                  :
                </span>
                <FlipUnit
                  value={parts.minutes}
                  isFullscreen={fullscreen.isFullscreen}
                  scale={scale}
                />
                {showSeconds && (
                  <>
                    <span
                      className={cn(
                        'pt-mono text-4xl font-bold text-[var(--pt-ink-muted)] transition-opacity sm:text-6xl',
                        colonOpacity,
                      )}
                    >
                      :
                    </span>
                    <FlipUnit
                      value={parts.seconds}
                      isFullscreen={fullscreen.isFullscreen}
                      scale={scale}
                    />
                  </>
                )}
              </div>
            ) : style === 'analog' ? (
              <div className="flex flex-col items-center gap-4">
                <AnalogFace
                  date={now}
                  showSeconds={showSeconds}
                  isFullscreen={fullscreen.isFullscreen}
                />
                <div className="pt-mono text-xl font-bold tabular-nums text-[var(--pt-ink)] sm:text-2xl">
                  {parts.hours}:{parts.minutes}
                  {showSeconds ? `:${parts.seconds}` : ''}
                  {parts.period ? ` ${parts.period}` : ''}
                </div>
              </div>
            ) : (
              <div
                className={cn(
                  'select-none font-bold leading-none tabular-nums text-[var(--pt-ink)]',
                  style === 'digital' ? 'pt-mono tracking-tight' : 'pt-display tracking-normal',
                  digitalSizeClass,
                )}
              >
                <span>{parts.hours}</span>
                <span className={cn('mx-1 transition-opacity', colonOpacity)}>:</span>
                <span>{parts.minutes}</span>
                {showSeconds && (
                  <>
                    <span className={cn('mx-1 transition-opacity', colonOpacity)}>:</span>
                    <span className="text-[var(--pt-accent)]">{parts.seconds}</span>
                  </>
                )}
                {parts.period && (
                  <span className="ml-3 align-top pt-mono text-[0.28em] font-semibold tracking-widest text-[var(--pt-ink-muted)]">
                    {parts.period}
                  </span>
                )}
              </div>
            )}

            {/* Date & Timezone Footer */}
            {showDate && dateLine && (
              <div
                className={cn(
                  'mt-6 font-medium text-[var(--pt-ink-soft)]',
                  fullscreen.isFullscreen ? 'text-lg sm:text-2xl' : 'text-sm sm:text-base',
                )}
              >
                {dateLine}
              </div>
            )}

            {showTimezone && tzInfo.tz && (
              <div className="mt-2 flex flex-wrap items-center justify-center gap-2 pt-mono text-xs text-[var(--pt-ink-muted)]">
                <span>{tzInfo.tz}</span>
                <span>·</span>
                <span>{tzInfo.summary}</span>
              </div>
            )}
          </div>

          {!fullscreen.isFullscreen && (
            <p className="mt-2 text-center pt-mono text-[11px] text-[var(--pt-ink-muted)]">
              {copy.shortcutsHint}
            </p>
          )}
        </div>
      </div>

      {/* Controls & Styling Options */}
      <ToolPanel eyebrow={copy.settingsEyebrow} title={copy.settingsTitle}>
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <ToolField label={copy.styleLabel}>
              <div className="flex flex-wrap gap-1.5">
                {(['flip', 'digital', 'editorial', 'analog'] as ClockStyle[]).map((s) => (
                  <button
                    key={s}
                    type="button"
                    data-active={style === s ? 'true' : 'false'}
                    onClick={() => setStyle(s)}
                    className="pt-tab px-3 py-1.5 text-xs"
                  >
                    {copy.styles[s]}
                  </button>
                ))}
              </div>
            </ToolField>

            <ToolField label={copy.scaleLabel}>
              <div className="flex flex-wrap gap-1.5">
                {(['compact', 'large', 'giant'] as ScaleSize[]).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    data-active={scale === sz ? 'true' : 'false'}
                    onClick={() => setScale(sz)}
                    className="pt-tab px-3 py-1.5 text-xs"
                  >
                    {copy.scales[sz]}
                  </button>
                ))}
              </div>
            </ToolField>
          </div>

          <ToolField label={copy.captionLabel}>
            <ToolInput
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder={copy.captionPlaceholder}
            />
          </ToolField>

          <div className="grid grid-cols-1 gap-3 border-t border-[var(--pt-border-subtle)] pt-4 sm:grid-cols-2 lg:grid-cols-3">
            <ToolToggle checked={use24h} onChange={setUse24h} label={copy.use24h} />
            <ToolToggle
              checked={showSeconds}
              onChange={setShowSeconds}
              label={copy.showSeconds}
            />
            <ToolToggle checked={showDate} onChange={setShowDate} label={copy.showDate} />
            <ToolToggle
              checked={showTimezone}
              onChange={setShowTimezone}
              label={copy.showTimezone}
            />
            <ToolToggle
              checked={blinkColon}
              onChange={setBlinkColon}
              label={copy.blinkColon}
            />
            <ToolToggle
              checked={keepAwake}
              onChange={setKeepAwake}
              label={copy.keepAwake}
            />
          </div>
        </div>
      </ToolPanel>
    </div>
  )
}
