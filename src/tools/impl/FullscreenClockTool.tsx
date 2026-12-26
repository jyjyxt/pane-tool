import { Maximize2, Minimize2, Moon, Sun, SunDim } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
  ToolToggle,
  cn,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { useTheme } from '#/themes/ThemeProvider'
import {
  formatClockParts,
  getIsoWeekAndDayOfYear,
  isTypingTarget,
  pad2,
  safeLoadStorage,
  safeSaveStorage,
} from '#/tools/time/timeFormat'
import type { YmdParts } from '#/tools/time/timeFormat'
import { useFullscreenStage, useWakeLock } from '#/tools/time/useFullscreenWakeLock'

type ClockStyle = 'flip' | 'digital' | 'editorial' | 'analog'
type ScaleSize = 'compact' | 'large' | 'giant'

const CLOCK_STYLES: readonly ClockStyle[] = ['flip', 'digital', 'editorial', 'analog']
const SCALE_SIZES: readonly ScaleSize[] = ['compact', 'large', 'giant']

const STORAGE_KEY = 'panetool:fullscreen-clock:v1'
const MAX_CAPTION_LENGTH = 80

const TIMEZONE_OPTIONS = [
  'local',
  'UTC',
  'America/New_York',
  'America/Chicago',
  'America/Los_Angeles',
  'Europe/London',
  'Europe/Paris',
  'Europe/Berlin',
  'Asia/Dubai',
  'Asia/Kolkata',
  'Asia/Singapore',
  'Asia/Shanghai',
  'Asia/Tokyo',
  'Asia/Seoul',
  'Australia/Sydney',
  'Pacific/Auckland',
] as const

type TimeZoneOption = (typeof TIMEZONE_OPTIONS)[number]

const VALID_TIMEZONES = new Set<string>(TIMEZONE_OPTIONS)

const ANALOG_TICKS = Array.from({ length: 60 }, (_, i) => {
  const major = i % 5 === 0
  const angle = (i * 6 * Math.PI) / 180
  const r1 = major ? 88 : 96
  const r2 = 102
  return {
    index: i,
    major,
    x1: 120 + r1 * Math.sin(angle),
    y1: 120 - r1 * Math.cos(angle),
    x2: 120 + r2 * Math.sin(angle),
    y2: 120 - r2 * Math.cos(angle),
  }
})

interface ClockPreferences {
  style: ClockStyle
  scale: ScaleSize
  use24h: boolean
  showSeconds: boolean
  showDate: boolean
  showTimezone: boolean
  blinkColon: boolean
  keepAwake: boolean
  caption: string
  timeZone: TimeZoneOption
  dimMode: boolean
}

const DEFAULT_PREFS: ClockPreferences = {
  style: 'flip',
  scale: 'large',
  use24h: true,
  showSeconds: true,
  showDate: true,
  showTimezone: true,
  blinkColon: false,
  keepAwake: true,
  caption: '',
  timeZone: 'local',
  dimMode: false,
}

function sanitizePreferences(raw: unknown): ClockPreferences {
  if (!raw || typeof raw !== 'object') return DEFAULT_PREFS
  const obj = raw as Record<string, unknown>
  const style = CLOCK_STYLES.includes(obj.style as ClockStyle)
    ? (obj.style as ClockStyle)
    : DEFAULT_PREFS.style
  const scale = SCALE_SIZES.includes(obj.scale as ScaleSize)
    ? (obj.scale as ScaleSize)
    : DEFAULT_PREFS.scale
  const timeZone =
    typeof obj.timeZone === 'string' && VALID_TIMEZONES.has(obj.timeZone)
      ? (obj.timeZone as TimeZoneOption)
      : DEFAULT_PREFS.timeZone
  const caption =
    typeof obj.caption === 'string'
      ? obj.caption.slice(0, MAX_CAPTION_LENGTH)
      : DEFAULT_PREFS.caption

  return {
    style,
    scale,
    use24h: typeof obj.use24h === 'boolean' ? obj.use24h : DEFAULT_PREFS.use24h,
    showSeconds:
      typeof obj.showSeconds === 'boolean' ? obj.showSeconds : DEFAULT_PREFS.showSeconds,
    showDate: typeof obj.showDate === 'boolean' ? obj.showDate : DEFAULT_PREFS.showDate,
    showTimezone:
      typeof obj.showTimezone === 'boolean' ? obj.showTimezone : DEFAULT_PREFS.showTimezone,
    blinkColon:
      typeof obj.blinkColon === 'boolean' ? obj.blinkColon : DEFAULT_PREFS.blinkColon,
    keepAwake:
      typeof obj.keepAwake === 'boolean' ? obj.keepAwake : DEFAULT_PREFS.keepAwake,
    caption,
    timeZone,
    dimMode: typeof obj.dimMode === 'boolean' ? obj.dimMode : DEFAULT_PREFS.dimMode,
  }
}

interface ResolvedClockData {
  hours: string
  minutes: string
  seconds: string
  period: 'AM' | 'PM' | null
  hours24: number
  minutesNum: number
  secondsNum: number
  ymd: YmdParts
  dateKey: string
}

function getClockDataInTimeZone(
  date: Date,
  use24h: boolean,
  timeZone: TimeZoneOption,
): ResolvedClockData {
  if (timeZone !== 'local') {
    try {
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hourCycle: 'h23',
      }).formatToParts(date)

      let y = date.getFullYear()
      let m = date.getMonth() + 1
      let d = date.getDate()
      let h24 = date.getHours()
      let min = date.getMinutes()
      let sec = date.getSeconds()

      for (const part of parts) {
        const num = Number(part.value)
        if (!Number.isFinite(num)) continue
        if (part.type === 'year') y = num
        else if (part.type === 'month') m = num
        else if (part.type === 'day') d = num
        else if (part.type === 'hour') h24 = num === 24 ? 0 : num
        else if (part.type === 'minute') min = num
        else if (part.type === 'second') sec = num
      }

      const period: 'AM' | 'PM' | null = use24h ? null : h24 >= 12 ? 'PM' : 'AM'
      const hDisplay = use24h ? h24 : h24 % 12 || 12

      return {
        hours: pad2(hDisplay),
        minutes: pad2(min),
        seconds: pad2(sec),
        period,
        hours24: h24,
        minutesNum: min,
        secondsNum: sec,
        ymd: { y, m, d },
        dateKey: `${y}-${m}-${d}`,
      }
    } catch {
      // Fall back to local time if Intl timezone formatting fails
    }
  }

  const localParts = formatClockParts(date, use24h)
  const y = date.getFullYear()
  const m = date.getMonth() + 1
  const d = date.getDate()
  return {
    hours: localParts.hours,
    minutes: localParts.minutes,
    seconds: localParts.seconds,
    period: localParts.period,
    hours24: date.getHours(),
    minutesNum: localParts.minutesNum,
    secondsNum: localParts.secondsNum,
    ymd: { y, m, d },
    dateKey: `${y}-${m}-${d}`,
  }
}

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
    timezoneLabel: string
    localTimezone: string
    use24h: string
    showSeconds: string
    showDate: string
    showTimezone: string
    blinkColon: string
    keepAwake: string
    dimMode: string
    dimShort: string
    darkModeShort: string
    lightModeShort: string
    wakeActive: string
    wakePaused: string
    wakeUnsupported: string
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
    timezoneLabel: 'Timezone',
    localTimezone: 'Local Time',
    use24h: '24-hour clock',
    showSeconds: 'Show seconds',
    showDate: 'Show date & weekday',
    showTimezone: 'Show timezone & week #',
    blinkColon: 'Pulse colon separator',
    keepAwake: 'Keep screen awake (Wake Lock)',
    dimMode: 'Night dim mode (bedside / studio)',
    dimShort: 'Dim',
    darkModeShort: 'Dark',
    lightModeShort: 'Light',
    wakeActive: 'Screen Awake',
    wakePaused: 'Wake Lock Paused',
    wakeUnsupported: 'Wake Lock Unsupported',
    captionLabel: 'Optional Banner / Room Label',
    captionPlaceholder: 'e.g. Deep Work · Exam Hall · Studio Desk',
    fullscreen: 'Enter Fullscreen',
    exitFullscreen: 'Exit Fullscreen',
    shortcutsHint:
      'Double-click clock or press F for fullscreen · Esc to exit · Alt+T / Alt+D to switch theme & dark mode',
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
    timezoneLabel: '显示时区',
    localTimezone: '本地时区',
    use24h: '24 小时制',
    showSeconds: '显示秒数',
    showDate: '显示日期与星期',
    showTimezone: '显示时区与周数',
    blinkColon: '冒号按秒律动',
    keepAwake: '防熄屏（保持屏幕常亮）',
    dimMode: '夜间柔光模式（床头 / 桌面）',
    dimShort: '柔光',
    darkModeShort: '深色',
    lightModeShort: '浅色',
    wakeActive: '防熄屏生效中',
    wakePaused: '防熄屏待机',
    wakeUnsupported: '浏览器不支持防熄屏',
    captionLabel: '自定义顶部标语 / 场景标签',
    captionPlaceholder: '例如：专注自习中 · 考场计时 · 桌面时钟',
    fullscreen: '进入全屏',
    exitFullscreen: '退出全屏',
    shortcutsHint:
      '双击表盘或按 F 全屏切换 · Esc 退出 · Alt+T / Alt+D 直接切换主题与深浅色',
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
    timezoneLabel: 'タイムゾーン',
    localTimezone: 'ローカル時刻',
    use24h: '24時間表記',
    showSeconds: '秒を表示',
    showDate: '日付・曜日を表示',
    showTimezone: 'タイムゾーン・週番号を表示',
    blinkColon: 'コロンを秒ごとに点滅',
    keepAwake: '画面スリープを防止',
    dimMode: 'ナイト減光モード（ベッドサイド向け）',
    dimShort: '減光',
    darkModeShort: 'ダーク',
    lightModeShort: 'ライト',
    wakeActive: 'スリープ防止中',
    wakePaused: 'スリープ防止待機',
    wakeUnsupported: 'スリープ防止非対応',
    captionLabel: '任意のキャプション／見出し',
    captionPlaceholder: '例：集中タイム・自習室・デスクトップ時計',
    fullscreen: '全画面表示',
    exitFullscreen: '全画面終了',
    shortcutsHint:
      '時計をダブルクリックまたは F キーで全画面切替 · Esc で終了 · Alt+T / Alt+D でテーマ・ダーク切替',
    dayOfYear: (day, week) => `年間 ${day} 日目 · 第 ${week} 週`,
  },
}

function FlipUnit({
  value,
  subLabel,
  isFullscreen,
  scale,
  showSeconds,
}: {
  value: string
  subLabel?: string | null
  isFullscreen: boolean
  scale: ScaleSize
  showSeconds: boolean
}) {
  const sizeClass = isFullscreen
    ? showSeconds
      ? scale === 'giant'
        ? 'h-[clamp(5.2rem,20vw,17rem)] w-[clamp(4.6rem,23vw,15rem)] text-[clamp(2.5rem,11.5vw,10rem)]'
        : scale === 'large'
          ? 'h-[clamp(4.8rem,17vw,13.5rem)] w-[clamp(4.3rem,20vw,12rem)] text-[clamp(2.2rem,9.5vw,7.8rem)]'
          : 'h-[clamp(4.4rem,14vw,10.5rem)] w-[clamp(4rem,16vw,9.5rem)] text-[clamp(2rem,7.2vw,5.8rem)]'
      : scale === 'giant'
        ? 'h-[clamp(7rem,26vw,19rem)] w-[clamp(6.4rem,32vw,17rem)] text-[clamp(3.6rem,16vw,11.5rem)]'
        : scale === 'large'
          ? 'h-[clamp(6.2rem,22vw,15rem)] w-[clamp(5.6rem,27vw,13.5rem)] text-[clamp(3.1rem,13vw,9rem)]'
          : 'h-[clamp(5.4rem,17vw,11.5rem)] w-[clamp(5rem,21vw,10.5rem)] text-[clamp(2.6rem,9.5vw,6.8rem)]'
    : showSeconds
      ? scale === 'giant'
        ? 'h-[clamp(5.2rem,19vw,10rem)] w-[clamp(4.5rem,22vw,9rem)] text-[clamp(2.4rem,10.5vw,4.5rem)]'
        : scale === 'large'
          ? 'h-[clamp(4.8rem,17vw,8.5rem)] w-[clamp(4.2rem,20vw,7.6rem)] text-[clamp(2.1rem,9vw,3.75rem)]'
          : 'h-[clamp(4.4rem,15vw,7rem)] w-[clamp(3.9rem,18vw,6.2rem)] text-[clamp(1.85rem,7.5vw,3rem)]'
      : scale === 'giant'
        ? 'h-[clamp(6.5rem,24vw,10.5rem)] w-[clamp(5.8rem,28vw,9.5rem)] text-[clamp(3.2rem,13vw,4.8rem)]'
        : scale === 'large'
          ? 'h-[clamp(5.8rem,21vw,9rem)] w-[clamp(5.2rem,24vw,8rem)] text-[clamp(2.8rem,11vw,4rem)]'
          : 'h-[clamp(5rem,18vw,7.2rem)] w-[clamp(4.6rem,21vw,6.5rem)] text-[clamp(2.3rem,9vw,3.2rem)]'

  return (
    <div
      className={cn(
        'relative flex shrink-0 items-center justify-center overflow-hidden border-2 border-[var(--pt-border-strong)] bg-[var(--pt-surface-elevated)] pt-mono font-bold tabular-nums text-[var(--pt-ink)] shadow-sm',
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
        <span className="absolute top-1.5 left-1.5 z-20 pt-mono text-[10px] leading-none font-bold tracking-widest text-[var(--pt-accent)] sm:top-2 sm:left-2.5 sm:text-xs">
          {subLabel}
        </span>
      )}
    </div>
  )
}

function AnalogFace({
  hours24,
  minutes,
  seconds,
  showSeconds,
  isFullscreen,
  scale,
}: {
  hours24: number
  minutes: number
  seconds: number
  showSeconds: boolean
  isFullscreen: boolean
  scale: ScaleSize
}) {
  const m = minutes + seconds / 60
  const h = (hours24 % 12) + m / 60

  const hourAngle = h * 30
  const minAngle = m * 6
  const secAngle = seconds * 6

  const dialSizeClass = isFullscreen
    ? scale === 'giant'
      ? 'h-[min(74vh,84vw,640px)] w-[min(74vh,84vw,640px)]'
      : scale === 'large'
        ? 'h-[min(60vh,78vw,500px)] w-[min(60vh,78vw,500px)]'
        : 'h-[min(46vh,68vw,360px)] w-[min(46vh,68vw,360px)]'
    : scale === 'giant'
      ? 'h-72 w-72 sm:h-80 sm:w-80'
      : scale === 'large'
        ? 'h-60 w-60 sm:h-72 sm:w-72'
        : 'h-48 w-48 sm:h-56 sm:w-56'

  return (
    <svg
      viewBox="0 0 240 240"
      className={cn('select-none', dialSizeClass)}
      role="img"
      aria-label={`${pad2(hours24)}:${pad2(minutes)}`}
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
      {ANALOG_TICKS.map((tick) => (
        <line
          key={tick.index}
          x1={tick.x1}
          y1={tick.y1}
          x2={tick.x2}
          y2={tick.y2}
          stroke={tick.major ? 'var(--pt-ink)' : 'var(--pt-ink-muted)'}
          strokeWidth={tick.major ? 2.6 : 1}
          strokeLinecap="square"
        />
      ))}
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
  const { resolvedColorMode, toggleDarkMode } = useTheme()
  const stageRef = useRef<HTMLDivElement>(null)
  const hudRef = useRef<HTMLDivElement>(null)
  const hudHoveredRef = useRef(false)
  const hudFocusedRef = useRef(false)
  const hideTimerRef = useRef<number | null>(null)

  const [now, setNow] = useState<Date | null>(null)
  const [hydrated, setHydrated] = useState(false)
  const [style, setStyle] = useState<ClockStyle>(DEFAULT_PREFS.style)
  const [scale, setScale] = useState<ScaleSize>(DEFAULT_PREFS.scale)
  const [use24h, setUse24h] = useState(DEFAULT_PREFS.use24h)
  const [showSeconds, setShowSeconds] = useState(DEFAULT_PREFS.showSeconds)
  const [showDate, setShowDate] = useState(DEFAULT_PREFS.showDate)
  const [showTimezone, setShowTimezone] = useState(DEFAULT_PREFS.showTimezone)
  const [blinkColon, setBlinkColon] = useState(DEFAULT_PREFS.blinkColon)
  const [keepAwake, setKeepAwake] = useState(DEFAULT_PREFS.keepAwake)
  const [caption, setCaption] = useState(DEFAULT_PREFS.caption)
  const [timeZone, setTimeZone] = useState<TimeZoneOption>(DEFAULT_PREFS.timeZone)
  const [dimMode, setDimMode] = useState(DEFAULT_PREFS.dimMode)
  const [controlsVisible, setControlsVisible] = useState(true)

  const fullscreen = useFullscreenStage(stageRef)
  const wakeLock = useWakeLock(keepAwake)

  // Hydrate saved clock preferences on mount
  useEffect(() => {
    const loaded = sanitizePreferences(safeLoadStorage<unknown>(STORAGE_KEY, null))
    setStyle(loaded.style)
    setScale(loaded.scale)
    setUse24h(loaded.use24h)
    setShowSeconds(loaded.showSeconds)
    setShowDate(loaded.showDate)
    setShowTimezone(loaded.showTimezone)
    setBlinkColon(loaded.blinkColon)
    setKeepAwake(loaded.keepAwake)
    setCaption(loaded.caption)
    setTimeZone(loaded.timeZone)
    setDimMode(loaded.dimMode)
    setHydrated(true)
  }, [])

  // Persist clock preferences
  useEffect(() => {
    if (!hydrated) return
    const prefs: ClockPreferences = {
      style,
      scale,
      use24h,
      showSeconds,
      showDate,
      showTimezone,
      blinkColon,
      keepAwake,
      caption,
      timeZone,
      dimMode,
    }
    safeSaveStorage(STORAGE_KEY, prefs)
  }, [
    hydrated,
    style,
    scale,
    use24h,
    showSeconds,
    showDate,
    showTimezone,
    blinkColon,
    keepAwake,
    caption,
    timeZone,
    dimMode,
  ])

  // Client-only live ticker — only updates state when the displayed second (or minute) changes
  const needSecondTick = showSeconds || blinkColon
  useEffect(() => {
    const stepMs = needSecondTick ? 1000 : 60_000
    const initial = Date.now()
    let lastBucket = Math.floor(initial / stepMs)
    setNow(new Date(initial))

    const id = window.setInterval(() => {
      const currentMs = Date.now()
      const bucket = Math.floor(currentMs / stepMs)
      if (bucket !== lastBucket) {
        lastBucket = bucket
        setNow(new Date(currentMs))
      }
    }, 250)
    return () => window.clearInterval(id)
  }, [needSecondTick])

  const scheduleHudHide = useCallback(() => {
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current)
      hideTimerRef.current = null
    }
    if (hudHoveredRef.current || hudFocusedRef.current) return
    hideTimerRef.current = window.setTimeout(() => {
      if (!hudHoveredRef.current && !hudFocusedRef.current) {
        setControlsVisible(false)
      }
    }, 2600)
  }, [])

  // Auto-hide fullscreen HUD when idle; wake on pointer/touch/keyboard and pause while HUD is hovered/focused
  useEffect(() => {
    if (!fullscreen.isFullscreen) {
      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current)
        hideTimerRef.current = null
      }
      hudHoveredRef.current = false
      hudFocusedRef.current = false
      setControlsVisible(true)
      return
    }

    const wakeHud = () => {
      setControlsVisible(true)
      scheduleHudHide()
    }

    scheduleHudHide()
    window.addEventListener('mousemove', wakeHud)
    window.addEventListener('pointerdown', wakeHud)
    window.addEventListener('touchstart', wakeHud)
    window.addEventListener('keydown', wakeHud)
    return () => {
      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current)
        hideTimerRef.current = null
      }
      window.removeEventListener('mousemove', wakeHud)
      window.removeEventListener('pointerdown', wakeHud)
      window.removeEventListener('touchstart', wakeHud)
      window.removeEventListener('keydown', wakeHud)
    }
  }, [fullscreen.isFullscreen, scheduleHudHide])

  // Keep hidden fullscreen HUD non-interactive via `inert`
  useEffect(() => {
    const el = hudRef.current as (HTMLDivElement & { inert?: boolean }) | null
    if (!el) return
    el.inert = fullscreen.isFullscreen && !controlsVisible
  }, [fullscreen.isFullscreen, controlsVisible])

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

  const clockData = useMemo(
    () => (now ? getClockDataInTimeZone(now, use24h, timeZone) : null),
    [now, use24h, timeZone],
  )

  const dateKey = clockData?.dateKey ?? ''
  const ymdY = clockData?.ymd.y ?? 0
  const ymdM = clockData?.ymd.m ?? 0
  const ymdD = clockData?.ymd.d ?? 0

  const dateLine = useMemo(() => {
    if (!dateKey || !ymdY) return ''
    try {
      const anchor = new Date(Date.UTC(ymdY, ymdM - 1, ymdD, 12, 0, 0))
      return new Intl.DateTimeFormat(copy.dateLocale, {
        timeZone: 'UTC',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        weekday: 'long',
      }).format(anchor)
    } catch {
      return `${ymdY}-${pad2(ymdM)}-${pad2(ymdD)}`
    }
  }, [dateKey, ymdY, ymdM, ymdD, copy.dateLocale])

  const tzInfo = useMemo(() => {
    if (!dateKey || !ymdY) return { tz: '', summary: '' }
    let resolvedTz = timeZone === 'local' ? 'Local' : timeZone
    if (timeZone === 'local') {
      try {
        resolvedTz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Local'
      } catch {
        resolvedTz = 'Local'
      }
    }
    const { dayOfYear, isoWeek } = getIsoWeekAndDayOfYear({
      y: ymdY,
      m: ymdM,
      d: ymdD,
    })
    return { tz: resolvedTz, summary: copy.dayOfYear(dayOfYear, isoWeek) }
  }, [dateKey, ymdY, ymdM, ymdD, timeZone, copy])

  const colonOpacity =
    blinkColon && clockData && clockData.secondsNum % 2 === 1
      ? 'opacity-25'
      : 'opacity-100'

  const hasPeriod = !use24h
  const digitalSizeClass = fullscreen.isFullscreen
    ? showSeconds
      ? hasPeriod
        ? scale === 'giant'
          ? 'text-[clamp(2.4rem,11.5vw,11.5rem)]'
          : scale === 'large'
            ? 'text-[clamp(2.1rem,9.5vw,9rem)]'
            : 'text-[clamp(1.85rem,7.5vw,6.8rem)]'
        : scale === 'giant'
          ? 'text-[clamp(2.8rem,13.5vw,13.5rem)]'
          : scale === 'large'
            ? 'text-[clamp(2.4rem,11vw,10.5rem)]'
            : 'text-[clamp(2rem,8.5vw,7.5rem)]'
      : hasPeriod
        ? scale === 'giant'
          ? 'text-[clamp(3.2rem,15.5vw,14rem)]'
          : scale === 'large'
            ? 'text-[clamp(2.8rem,12.5vw,11rem)]'
            : 'text-[clamp(2.3rem,9.5vw,8rem)]'
        : scale === 'giant'
          ? 'text-[clamp(4rem,20vw,16rem)]'
          : scale === 'large'
            ? 'text-[clamp(3.4rem,15.5vw,12rem)]'
            : 'text-[clamp(2.8rem,11.5vw,8.8rem)]'
    : showSeconds
      ? hasPeriod
        ? scale === 'giant'
          ? 'text-[clamp(2.1rem,8.5vw,5.4rem)]'
          : scale === 'large'
            ? 'text-[clamp(1.9rem,7.5vw,4.5rem)]'
            : 'text-[clamp(1.7rem,6vw,3.6rem)]'
        : scale === 'giant'
          ? 'text-[clamp(2.4rem,9.5vw,6.2rem)]'
          : scale === 'large'
            ? 'text-[clamp(2.1rem,8vw,5rem)]'
            : 'text-[clamp(1.85rem,6.5vw,3.8rem)]'
      : scale === 'giant'
        ? 'text-[clamp(3rem,12vw,6.8rem)]'
        : scale === 'large'
          ? 'text-[clamp(2.6rem,10vw,5.5rem)]'
          : 'text-[clamp(2.2rem,8vw,4.2rem)]'

  const handleStageDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null
    if (target?.closest('button, input, select, a, [data-clock-hud="true"]')) {
      return
    }
    fullscreen.toggle()
  }

  const wakeBadge = keepAwake ? (
    !wakeLock.supported ? (
      <ToolBadge tone="neutral">{copy.wakeUnsupported}</ToolBadge>
    ) : wakeLock.active ? (
      <ToolBadge tone="success">{copy.wakeActive}</ToolBadge>
    ) : (
      <ToolBadge tone="neutral">{copy.wakePaused}</ToolBadge>
    )
  ) : null

  return (
    <div className="space-y-4">
      {/* Live Clock Stage */}
      <div
        ref={stageRef}
        onDoubleClick={handleStageDoubleClick}
        className={cn(
          fullscreen.isFullscreen
            ? 'fixed inset-0 z-50 flex min-h-[100dvh] flex-col items-center justify-center bg-[var(--pt-bg)] px-[max(1rem,env(safe-area-inset-left))] py-[max(1.5rem,env(safe-area-inset-top))] sm:p-12'
            : '',
          fullscreen.isFullscreen && !controlsVisible && 'cursor-none',
        )}
      >
        {/* Fullscreen Floating Top HUD */}
        {fullscreen.isFullscreen && (
          <div
            ref={hudRef}
            data-clock-hud="true"
            aria-hidden={!controlsVisible}
            onMouseEnter={() => {
              hudHoveredRef.current = true
              if (hideTimerRef.current !== null) {
                window.clearTimeout(hideTimerRef.current)
                hideTimerRef.current = null
              }
            }}
            onMouseLeave={() => {
              hudHoveredRef.current = false
              scheduleHudHide()
            }}
            onFocusCapture={() => {
              hudFocusedRef.current = true
              setControlsVisible(true)
              if (hideTimerRef.current !== null) {
                window.clearTimeout(hideTimerRef.current)
                hideTimerRef.current = null
              }
            }}
            onBlurCapture={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                hudFocusedRef.current = false
                scheduleHudHide()
              }
            }}
            className={cn(
              'fixed inset-x-0 top-[max(1.25rem,env(safe-area-inset-top))] z-20 flex flex-wrap items-center justify-center gap-2 px-4 transition-opacity duration-300',
              controlsVisible ? 'opacity-100' : 'pointer-events-none opacity-0',
            )}
          >
            <div className="pt-panel flex flex-wrap items-center justify-center gap-1.5 px-3 py-1.5">
              {CLOCK_STYLES.map((s) => (
                <button
                  key={s}
                  type="button"
                  aria-pressed={style === s}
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
                variant={dimMode ? 'secondary' : 'ghost'}
                size="sm"
                aria-pressed={dimMode}
                onClick={() => setDimMode((v) => !v)}
              >
                <SunDim className="h-3.5 w-3.5" />
                <span>{copy.dimShort}</span>
              </ToolButton>
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={toggleDarkMode}
              >
                {resolvedColorMode === 'dark' ? (
                  <Sun className="h-3.5 w-3.5" />
                ) : (
                  <Moon className="h-3.5 w-3.5" />
                )}
                <span>
                  {resolvedColorMode === 'dark'
                    ? copy.lightModeShort
                    : copy.darkModeShort}
                </span>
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
                {wakeBadge}
                <ToolButton variant="primary" size="sm" onClick={fullscreen.toggle}>
                  <Maximize2 className="h-3.5 w-3.5" />
                  <span>{copy.fullscreen}</span>
                </ToolButton>
              </div>
            </div>
          )}

          <div
            className={cn(
              'flex w-full flex-col items-center justify-center transition-opacity duration-300',
              dimMode && 'opacity-45',
            )}
          >
            {/* Optional Room / Banner Caption */}
            {caption.trim() && (
              <div
                className={cn(
                  'pt-label mb-4 max-w-full break-words text-center tracking-[0.22em] text-[var(--pt-accent)]',
                  fullscreen.isFullscreen && 'mb-6 text-sm sm:text-base',
                )}
              >
                {caption.trim()}
              </div>
            )}

            {/* Clock Face */}
            <div className="flex min-h-[190px] w-full flex-col items-center justify-center py-4 sm:py-6">
              {!clockData ? (
                <div className="pt-mono text-3xl text-[var(--pt-ink-muted)]">--:--:--</div>
              ) : style === 'flip' ? (
                <div className="flex max-w-full flex-nowrap items-center justify-center gap-1.5 sm:gap-3.5">
                  <FlipUnit
                    value={clockData.hours}
                    subLabel={clockData.period}
                    isFullscreen={fullscreen.isFullscreen}
                    scale={scale}
                    showSeconds={showSeconds}
                  />
                  <span
                    className={cn(
                      'pt-mono text-2xl font-bold text-[var(--pt-ink-muted)] transition-opacity sm:text-5xl',
                      colonOpacity,
                    )}
                  >
                    :
                  </span>
                  <FlipUnit
                    value={clockData.minutes}
                    isFullscreen={fullscreen.isFullscreen}
                    scale={scale}
                    showSeconds={showSeconds}
                  />
                  {showSeconds && (
                    <>
                      <span
                        className={cn(
                          'pt-mono text-2xl font-bold text-[var(--pt-ink-muted)] transition-opacity sm:text-5xl',
                          colonOpacity,
                        )}
                      >
                        :
                      </span>
                      <FlipUnit
                        value={clockData.seconds}
                        isFullscreen={fullscreen.isFullscreen}
                        scale={scale}
                        showSeconds={showSeconds}
                      />
                    </>
                  )}
                </div>
              ) : style === 'analog' ? (
                <div className="flex flex-col items-center gap-4">
                  <AnalogFace
                    hours24={clockData.hours24}
                    minutes={clockData.minutesNum}
                    seconds={clockData.secondsNum}
                    showSeconds={showSeconds}
                    isFullscreen={fullscreen.isFullscreen}
                    scale={scale}
                  />
                  <div className="pt-mono text-xl font-bold tabular-nums text-[var(--pt-ink)] sm:text-2xl">
                    {clockData.hours}:{clockData.minutes}
                    {showSeconds ? `:${clockData.seconds}` : ''}
                    {clockData.period ? ` ${clockData.period}` : ''}
                  </div>
                </div>
              ) : (
                <div
                  className={cn(
                    'max-w-full select-none whitespace-nowrap font-bold leading-none tabular-nums text-[var(--pt-ink)]',
                    style === 'digital'
                      ? 'pt-mono tracking-tight'
                      : 'pt-display tracking-normal',
                    digitalSizeClass,
                  )}
                >
                  <span>{clockData.hours}</span>
                  <span className={cn('mx-0.5 sm:mx-1 transition-opacity', colonOpacity)}>
                    :
                  </span>
                  <span>{clockData.minutes}</span>
                  {showSeconds && (
                    <>
                      <span
                        className={cn('mx-0.5 sm:mx-1 transition-opacity', colonOpacity)}
                      >
                        :
                      </span>
                      <span className="text-[var(--pt-accent)]">{clockData.seconds}</span>
                    </>
                  )}
                  {clockData.period && (
                    <span className="ml-2 sm:ml-3 align-top pt-mono text-[0.28em] font-semibold tracking-widest text-[var(--pt-ink-muted)]">
                      {clockData.period}
                    </span>
                  )}
                </div>
              )}

              {/* Date & Timezone Footer */}
              {showDate && dateLine && (
                <div
                  className={cn(
                    'mt-6 font-medium text-[var(--pt-ink-soft)]',
                    fullscreen.isFullscreen
                      ? 'text-lg sm:text-2xl'
                      : 'text-sm sm:text-base',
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
          </div>

          {!fullscreen.isFullscreen && (
            <p className="mt-2 text-center pt-mono text-xs text-[var(--pt-ink-muted)]">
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
                {CLOCK_STYLES.map((s) => (
                  <button
                    key={s}
                    type="button"
                    aria-pressed={style === s}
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
                {SCALE_SIZES.map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    aria-pressed={scale === sz}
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

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
            <ToolField label={copy.captionLabel} className="sm:col-span-7">
              <ToolInput
                value={caption}
                maxLength={MAX_CAPTION_LENGTH}
                onChange={(e) => setCaption(e.target.value.slice(0, MAX_CAPTION_LENGTH))}
                placeholder={copy.captionPlaceholder}
              />
            </ToolField>

            <ToolField label={copy.timezoneLabel} className="sm:col-span-5">
              <ToolSelect
                value={timeZone}
                onChange={(e) => setTimeZone(e.target.value as TimeZoneOption)}
                className="w-auto max-w-full"
              >
                {TIMEZONE_OPTIONS.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz === 'local' ? copy.localTimezone : tz}
                  </option>
                ))}
              </ToolSelect>
            </ToolField>
          </div>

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
            <ToolToggle
              checked={dimMode}
              onChange={setDimMode}
              label={copy.dimMode}
            />
          </div>
        </div>
      </ToolPanel>
    </div>
  )
}
