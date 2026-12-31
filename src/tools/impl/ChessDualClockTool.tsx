import {
  Flag,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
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
import { isTypingTarget } from '#/tools/time/timeFormat'
import { useFullscreenStage, useWakeLock } from '#/tools/time/useFullscreenWakeLock'

type ClockMode = 'fischer' | 'delay' | 'byoyomi'
type Side = 'p1' | 'p2'

interface Preset {
  id: string
  label: string
  mode: ClockMode
  baseSec: number
  incSec: number
  byoPeriods?: number
}

const PRESETS: Preset[] = [
  { id: 'bullet-1-0', label: 'Bullet 1+0', mode: 'fischer', baseSec: 60, incSec: 0 },
  { id: 'blitz-3-2', label: 'Blitz 3+2', mode: 'fischer', baseSec: 180, incSec: 2 },
  { id: 'blitz-5-0', label: 'Blitz 5+0', mode: 'fischer', baseSec: 300, incSec: 0 },
  { id: 'rapid-10-5', label: 'Rapid 10+5', mode: 'fischer', baseSec: 600, incSec: 5 },
  { id: 'rapid-15-10', label: 'Rapid 15+10', mode: 'fischer', baseSec: 900, incSec: 10 },
  { id: 'delay-5-3', label: 'Simple Delay 5m + 3s', mode: 'delay', baseSec: 300, incSec: 3 },
  { id: 'go-byoyomi', label: 'Go Byo-yomi 10m + 3×30s', mode: 'byoyomi', baseSec: 600, incSec: 30, byoPeriods: 3 },
]

function formatClockMs(ms: number): string {
  const safe = Math.max(0, ms)
  if (safe < 20000) {
    const sec = Math.floor(safe / 1000)
    const tenths = Math.floor((safe % 1000) / 100)
    return `00:${String(sec).padStart(2, '0')}.${tenths}`
  }
  const totalSec = Math.ceil(safe / 1000)
  const h = Math.floor(totalSec / 3600)
  const m = Math.floor((totalSec % 3600) / 60)
  const s = totalSec % 60
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

const CHESS_DIAL_R = 98
const CHESS_DIAL_C = 2 * Math.PI * CHESS_DIAL_R

const CHESS_DIAL_TICKS = Array.from({ length: 60 }, (_, idx) => {
  const angleRad = ((idx * 6 - 90) * Math.PI) / 180
  const isMajor = idx % 5 === 0
  const rInner = isMajor ? 79 : 84
  const rOuter = 89
  return {
    idx,
    isMajor,
    x1: 120 + rInner * Math.cos(angleRad),
    y1: 120 + rInner * Math.sin(angleRad),
    x2: 120 + rOuter * Math.cos(angleRad),
    y2: 120 + rOuter * Math.sin(angleRad),
  }
})

function ChessClockDial({
  ms,
  totalMs,
  isActive,
  isLow,
  isFlagged,
  inFullscreen,
}: {
  ms: number
  totalMs: number
  isActive: boolean
  isLow: boolean
  isFlagged: boolean
  inFullscreen: boolean
}) {
  const safeMs = Math.max(0, ms)
  const ratio = Math.min(1, Math.max(0, safeMs / Math.max(1, totalMs)))
  // Authentic tournament chess clock: hands sweep clockwise toward 12:00 where the red flag drops
  const secRem = (safeMs / 1000) % 60
  const minRem = (safeMs / 60_000) % 60
  const secAngle = safeMs <= 0 ? 0 : ((60 - secRem) % 60) * 6
  const minAngle = safeMs <= 0 ? 0 : ((60 - minRem) % 60) * 6
  const flagTilt = isFlagged ? 46 : isLow ? -20 : 0

  const strokeColor = isFlagged || isLow
    ? 'var(--pt-danger)'
    : isActive
      ? 'var(--pt-accent)'
      : 'var(--pt-border-strong)'

  return (
    <div
      className={cn(
        'relative flex aspect-square max-w-full items-center justify-center',
        inFullscreen
          ? 'h-[clamp(220px,44vmin,380px)] w-[clamp(220px,44vmin,380px)]'
          : 'h-[clamp(160px,33svh,310px)] w-[clamp(160px,33svh,310px)]',
      )}
    >
      <svg
        viewBox="0 0 240 240"
        className="h-full w-full overflow-visible"
        aria-hidden="true"
      >
        {/* Outer bezel & recessed face */}
        <circle
          cx={120}
          cy={120}
          r={CHESS_DIAL_R}
          fill="var(--pt-surface)"
          stroke="var(--pt-border-subtle)"
          strokeWidth={7}
        />

        {/* Remaining time perimeter arc */}
        <circle
          cx={120}
          cy={120}
          r={CHESS_DIAL_R}
          fill="none"
          stroke={strokeColor}
          strokeWidth={7}
          strokeLinecap="round"
          strokeDasharray={CHESS_DIAL_C}
          strokeDashoffset={CHESS_DIAL_C * (1 - ratio)}
          transform="rotate(-90 120 120)"
          className="transition-[stroke-dashoffset,stroke] duration-75"
        />

        {/* 60-tick precision dial ring */}
        {CHESS_DIAL_TICKS.map((t) => (
          <line
            key={t.idx}
            x1={t.x1}
            y1={t.y1}
            x2={t.x2}
            y2={t.y2}
            stroke={
              t.idx === 0
                ? 'var(--pt-danger)'
                : t.isMajor
                  ? 'var(--pt-ink-soft)'
                  : 'var(--pt-border-strong)'
            }
            strokeWidth={t.idx === 0 ? 2.5 : t.isMajor ? 1.8 : 1}
            opacity={t.idx === 0 ? 0.95 : t.isMajor ? 0.72 : 0.35}
          />
        ))}

        {/* Classic mechanical red fall-flag near 12 o'clock */}
        <g
          transform={`rotate(${flagTilt} 109 33)`}
          className="transition-transform duration-300"
        >
          <path
            d="M 109 33 L 118 33 L 116 54 L 106 50 Z"
            fill="var(--pt-danger)"
            opacity={isFlagged || isLow ? 0.95 : 0.42}
          />
          <circle cx={109} cy={33} r={2.2} fill="var(--pt-ink)" />
        </g>

        {/* Minute hand (creeping clockwise toward 12:00) */}
        <g transform={`rotate(${minAngle.toFixed(2)} 120 120)`}>
          <line
            x1={120}
            y1={128}
            x2={120}
            y2={62}
            stroke="var(--pt-ink)"
            strokeWidth={4}
            strokeLinecap="round"
            opacity={isActive ? 0.95 : 0.6}
          />
        </g>

        {/* Live sweeping second hand */}
        <g transform={`rotate(${secAngle.toFixed(2)} 120 120)`}>
          <line
            x1={120}
            y1={134}
            x2={120}
            y2={44}
            stroke={isFlagged || isLow ? 'var(--pt-danger)' : 'var(--pt-accent)'}
            strokeWidth={2.2}
            strokeLinecap="round"
            opacity={isActive || isFlagged ? 1 : 0.55}
          />
          <circle
            cx={120}
            cy={44}
            r={2.4}
            fill={isFlagged || isLow ? 'var(--pt-danger)' : 'var(--pt-accent)'}
          />
        </g>

        {/* Center mechanical arbor cap */}
        <circle
          cx={120}
          cy={120}
          r={5.5}
          fill="var(--pt-surface-elevated)"
          stroke={isActive ? 'var(--pt-accent)' : 'var(--pt-border-strong)'}
          strokeWidth={2.5}
        />
      </svg>
    </div>
  )
}

function playBeep(freq = 540, durationMs = 45) {
  try {
    const ctx = new AudioContext()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'triangle'
    osc.frequency.value = freq
    gain.gain.setValueAtTime(0.14, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durationMs / 1000)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + durationMs / 1000)
    window.setTimeout(() => void ctx.close(), durationMs + 100)
  } catch {
    // ignore audio restrictions
  }
}

const COPY: Record<
  LocaleId,
  {
    settingsTitle: string
    settingsBtn: string
    customBtn: string
    fullscreen: string
    exitFullscreen: string
    soundOn: string
    soundOff: string
    modeLabel: string
    modeFischer: string
    modeDelay: string
    modeByoyomi: string
    p1Minutes: string
    p2Minutes: string
    incSeconds: string
    byoPeriodsLabel: string
    soundLabel: string
    pauseBtn: string
    resumeBtn: string
    resetBtn: string
    tapToSwitch: string
    activeTurn: string
    flagged: string
    moves: string
    delaying: string
    byoLeft: string
    shortcutsHint: string
    player1: string
    player2: string
    statMoves: string
    ready: string
    running: string
    paused: string
    gameOver: string
    modeSummary: (mode: ClockMode, min: number, inc: number, periods: number) => string
    incrementAdded: (sec: number) => string
  }
> = {
  en: {
    settingsTitle: 'Time Control & Handicap Settings',
    settingsBtn: 'Time Control Settings',
    customBtn: 'Custom',
    fullscreen: 'Fullscreen',
    exitFullscreen: 'Exit Fullscreen',
    soundOn: 'Sound On',
    soundOff: 'Muted',
    modeLabel: 'Clock Mode',
    modeFischer: 'Fischer Increment (+sec per move)',
    modeDelay: 'Simple Delay (grace period)',
    modeByoyomi: 'Japanese Byo-yomi (Go periods)',
    p1Minutes: 'White / P1 (min)',
    p2Minutes: 'Black / P2 (min)',
    incSeconds: 'Increment / Delay / Period (sec)',
    byoPeriodsLabel: 'Byo-yomi Periods',
    soundLabel: 'Clock Click & Low-Time Sound',
    pauseBtn: 'Pause',
    resumeBtn: 'Resume',
    resetBtn: 'Reset',
    tapToSwitch: 'Tap or press Space to end turn',
    activeTurn: 'YOUR TURN',
    flagged: 'TIME OUT',
    moves: 'Moves',
    delaying: 'Delay',
    byoLeft: 'Byo-yomi',
    shortcutsHint: 'Shortcuts: Space / Enter = Hit clock · P = Pause/Resume · R = Reset · F = Fullscreen',
    player1: 'White / Player 1',
    player2: 'Black / Player 2',
    statMoves: 'Moves',
    ready: 'Ready',
    running: 'Running',
    paused: 'Paused',
    gameOver: 'Flag Fallen',
    modeSummary: (m, min, inc, periods) =>
      m === 'byoyomi'
        ? `${min}m + ${periods}×${inc}s`
        : m === 'delay'
          ? inc > 0
            ? `${min}m · ${inc}s delay`
            : `${min}m`
          : inc > 0
            ? `${min}m +${inc}s/move`
            : `${min}m`,
    incrementAdded: (sec) => `+${sec}s`,
  },
  'zh-CN': {
    settingsTitle: '时限规则与让子时间配置',
    settingsBtn: '时限与让子设置',
    customBtn: '自定义',
    fullscreen: '全屏',
    exitFullscreen: '退出全屏',
    soundOn: '音效开',
    soundOff: '已静音',
    modeLabel: '计时模式',
    modeFischer: '菲舍尔加秒（每步加秒 Fischer）',
    modeDelay: '延时保护（每步宽限 Delay）',
    modeByoyomi: '日式读秒（围棋保留时间 + 读秒次）',
    p1Minutes: '白方 / 玩家 1（分钟）',
    p2Minutes: '黑方 / 玩家 2（分钟）',
    incSeconds: '加秒 / 延时 / 单次读秒（秒）',
    byoPeriodsLabel: '读秒次数',
    soundLabel: '拍钟音效与超时提示音',
    pauseBtn: '暂停计时',
    resumeBtn: '继续计时',
    resetBtn: '重置棋钟',
    tapToSwitch: '点击大面板或按空格键拍钟换手',
    activeTurn: '当前走棋',
    flagged: '超时判负',
    moves: '步数',
    delaying: '延时保护',
    byoLeft: '读秒剩余',
    shortcutsHint: '快捷键：空格 / Enter = 拍钟换手 · P = 暂停/继续 · R = 重置 · F = 全屏',
    player1: '白方 / 玩家 1',
    player2: '黑方 / 玩家 2',
    statMoves: '总步数',
    ready: '就绪',
    running: '计时中',
    paused: '已暂停',
    gameOver: '超时结束',
    modeSummary: (m, min, inc, periods) =>
      m === 'byoyomi'
        ? `${min}分 + ${periods}×${inc}秒`
        : m === 'delay'
          ? inc > 0
            ? `${min}分 · 延时${inc}秒`
            : `${min}分包干`
          : inc > 0
            ? `${min}分 +${inc}秒/步`
            : `${min}分包干`,
    incrementAdded: (sec) => `+${sec}秒`,
  },
  ja: {
    settingsTitle: '持ち時間・ハンデ設定',
    settingsBtn: '持ち時間・ハンデ設定',
    customBtn: 'カスタム',
    fullscreen: '全画面',
    exitFullscreen: '全画面終了',
    soundOn: '音声オン',
    soundOff: 'ミュート',
    modeLabel: '計測方式',
    modeFischer: 'フィッシャー加算（1手ごと加算）',
    modeDelay: 'シンプルディレイ（猶予時間）',
    modeByoyomi: '日本式秒読み（囲碁・将棋向け）',
    p1Minutes: '先手 / P1（分）',
    p2Minutes: '後手 / P2（分）',
    incSeconds: '加算 / 猶予 / 秒読み（秒）',
    byoPeriodsLabel: '秒読み回数',
    soundLabel: 'クロック音＆切れ負け警告音',
    pauseBtn: '一時停止',
    resumeBtn: '再開',
    resetBtn: 'リセット',
    tapToSwitch: 'パネルをタップ または Space で手番切替',
    activeTurn: '手番中',
    flagged: '時間切れ',
    moves: '手数',
    delaying: 'ディレイ',
    byoLeft: '秒読み残',
    shortcutsHint: 'ショートカット：Space / Enter = 切替 · P = 一時停止 · R = リセット · F = 全画面',
    player1: '先手 / Player 1',
    player2: '後手 / Player 2',
    statMoves: '合計手数',
    ready: '待機中',
    running: '計測中',
    paused: '一時停止',
    gameOver: '時間切れ',
    modeSummary: (m, min, inc, periods) =>
      m === 'byoyomi'
        ? `${min}分 + ${periods}×${inc}秒`
        : m === 'delay'
          ? inc > 0
            ? `${min}分 · 猶予${inc}秒`
            : `${min}分切れ負け`
          : inc > 0
            ? `${min}分 +${inc}秒/手`
            : `${min}分切れ負け`,
    incrementAdded: (sec) => `+${sec}秒`,
  },
}

export function ChessDualClockTool() {
  const copy = useLocalizedCopy(COPY)
  const stageRef = useRef<HTMLDivElement>(null)

  const [mode, setMode] = useState<ClockMode>('fischer')
  const [p1BaseMin, setP1BaseMin] = useState(5)
  const [p2BaseMin, setP2BaseMin] = useState(5)
  const [incSec, setIncSec] = useState(2)
  const [byoPeriodsCfg, setByoPeriodsCfg] = useState(3)
  const [p1MinDraft, setP1MinDraft] = useState('5')
  const [p2MinDraft, setP2MinDraft] = useState('5')
  const [incSecDraft, setIncSecDraft] = useState('2')
  const [byoPeriodsDraft, setByoPeriodsDraft] = useState('3')
  const [soundOn, setSoundOn] = useState(true)
  const [settingsOpen, setSettingsOpen] = useState(false)

  const [p1Ms, setP1Ms] = useState(300_000)
  const [p2Ms, setP2Ms] = useState(300_000)
  const [p1Byo, setP1Byo] = useState(3)
  const [p2Byo, setP2Byo] = useState(3)
  const [p1InByo, setP1InByo] = useState(false)
  const [p2InByo, setP2InByo] = useState(false)
  const [delayLeftMs, setDelayLeftMs] = useState(0)
  const [movesP1, setMovesP1] = useState(0)
  const [movesP2, setMovesP2] = useState(0)
  const [activeSide, setActiveSide] = useState<Side | null>(null)
  const [isPaused, setIsPaused] = useState(false)
  const [flaggedSide, setFlaggedSide] = useState<Side | null>(null)
  const [incFlash, setIncFlash] = useState<{ side: Side; sec: number; seq: number } | null>(null)
  const incFlashTimerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (incFlashTimerRef.current !== null) {
        window.clearTimeout(incFlashTimerRef.current)
      }
    }
  }, [])

  const fullscreen = useFullscreenStage(stageRef)
  useWakeLock(Boolean(activeSide && !isPaused && !flaggedSide) || fullscreen.isFullscreen)

  const lastTickRef = useRef<number>(0)
  const delayLeftRef = useRef<number>(0)
  const clockRef = useRef({
    p1Ms: 300_000,
    p2Ms: 300_000,
    p1Byo: 3,
    p2Byo: 3,
    p1InByo: false,
    p2InByo: false,
  })

  const resetWith = useCallback(
    (
      nextMode: ClockMode,
      m1: number,
      m2: number,
      nextInc: number,
      nextPeriods: number,
      syncDrafts = true,
    ) => {
      const ms1 = Math.round(m1 * 60_000)
      const ms2 = Math.round(m2 * 60_000)
      clockRef.current = {
        p1Ms: ms1,
        p2Ms: ms2,
        p1Byo: nextPeriods,
        p2Byo: nextPeriods,
        p1InByo: false,
        p2InByo: false,
      }
      delayLeftRef.current = 0
      setMode(nextMode)
      setP1BaseMin(m1)
      setP2BaseMin(m2)
      setIncSec(nextInc)
      setByoPeriodsCfg(nextPeriods)
      if (syncDrafts) {
        setP1MinDraft(String(m1))
        setP2MinDraft(String(m2))
        setIncSecDraft(String(nextInc))
        setByoPeriodsDraft(String(nextPeriods))
      }
      setP1Ms(ms1)
      setP2Ms(ms2)
      setP1Byo(nextPeriods)
      setP2Byo(nextPeriods)
      setP1InByo(false)
      setP2InByo(false)
      setDelayLeftMs(0)
      setMovesP1(0)
      setMovesP2(0)
      setActiveSide(null)
      setIsPaused(false)
      setFlaggedSide(null)
      setIncFlash(null)
      if (incFlashTimerRef.current !== null) {
        window.clearTimeout(incFlashTimerRef.current)
        incFlashTimerRef.current = null
      }
    },
    [],
  )

  const handleReset = useCallback(() => {
    resetWith(mode, p1BaseMin, p2BaseMin, incSec, byoPeriodsCfg)
  }, [resetWith, mode, p1BaseMin, p2BaseMin, incSec, byoPeriodsCfg])

  const hitClock = useCallback(
    (pressedSide: Side) => {
      if (flaggedSide) return
      if (activeSide === null) {
        const next: Side = pressedSide === 'p1' ? 'p2' : 'p1'
        const nextDelay = mode === 'delay' ? incSec * 1000 : 0
        delayLeftRef.current = nextDelay
        setActiveSide(next)
        setIsPaused(false)
        setDelayLeftMs(nextDelay)
        lastTickRef.current = performance.now()
        if (soundOn) playBeep(580, 40)
        return
      }
      if (isPaused || activeSide !== pressedSide) return

      // Apply increment or reset current byo-yomi period for the side that just finished moving
      const triggerIncFlash = (side: Side, sec: number) => {
        if (incFlashTimerRef.current !== null) {
          window.clearTimeout(incFlashTimerRef.current)
        }
        setIncFlash((prev) => ({ side, sec, seq: (prev?.seq ?? 0) + 1 }))
        incFlashTimerRef.current = window.setTimeout(() => {
          setIncFlash(null)
          incFlashTimerRef.current = null
        }, 1200)
      }

      if (pressedSide === 'p1') {
        setMovesP1((c) => c + 1)
        if (mode === 'fischer' && incSec > 0) {
          clockRef.current.p1Ms += incSec * 1000
          setP1Ms(clockRef.current.p1Ms)
          triggerIncFlash('p1', incSec)
        }
        if (mode === 'byoyomi' && clockRef.current.p1InByo) {
          clockRef.current.p1Ms = incSec * 1000
          setP1Ms(clockRef.current.p1Ms)
        }
      } else {
        setMovesP2((c) => c + 1)
        if (mode === 'fischer' && incSec > 0) {
          clockRef.current.p2Ms += incSec * 1000
          setP2Ms(clockRef.current.p2Ms)
          triggerIncFlash('p2', incSec)
        }
        if (mode === 'byoyomi' && clockRef.current.p2InByo) {
          clockRef.current.p2Ms = incSec * 1000
          setP2Ms(clockRef.current.p2Ms)
        }
      }

      const next: Side = pressedSide === 'p1' ? 'p2' : 'p1'
      const nextDelay = mode === 'delay' ? incSec * 1000 : 0
      delayLeftRef.current = nextDelay
      setActiveSide(next)
      setDelayLeftMs(nextDelay)
      lastTickRef.current = performance.now()
      if (soundOn) playBeep(pressedSide === 'p1' ? 520 : 660, 40)
    },
    [flaggedSide, activeSide, isPaused, mode, incSec, soundOn],
  )

  // Precision 50ms clock tick loop
  useEffect(() => {
    if (!activeSide || isPaused || flaggedSide) return
    lastTickRef.current = performance.now()
    const id = window.setInterval(() => {
      const now = performance.now()
      const dt = Math.max(0, now - lastTickRef.current)
      lastTickRef.current = now

      let timeToDeduct = dt
      if (mode === 'delay' && delayLeftRef.current > 0) {
        const remainingDelay = delayLeftRef.current - dt
        if (remainingDelay > 0) {
          delayLeftRef.current = remainingDelay
          setDelayLeftMs(remainingDelay)
          return
        }
        delayLeftRef.current = 0
        setDelayLeftMs(0)
        timeToDeduct = -remainingDelay
      }

      if (timeToDeduct <= 0) return

      const isP1 = activeSide === 'p1'
      let ms = (isP1 ? clockRef.current.p1Ms : clockRef.current.p2Ms) - timeToDeduct
      let inByo = isP1 ? clockRef.current.p1InByo : clockRef.current.p2InByo
      let periodsLeft = isP1 ? clockRef.current.p1Byo : clockRef.current.p2Byo
      let beepedByo = false

      if (ms <= 0) {
        if (mode === 'byoyomi' && incSec > 0) {
          const periodMs = incSec * 1000
          if (!inByo && periodsLeft > 0) {
            inByo = true
            ms += periodMs
            beepedByo = true
          }
          while (ms <= 0 && inByo && periodsLeft > 1) {
            periodsLeft -= 1
            ms += periodMs
            beepedByo = true
          }
        }

        if (ms <= 0) {
          ms = 0
          if (mode === 'byoyomi' && inByo) {
            periodsLeft = 0
          }
          if (isP1) {
            clockRef.current.p1Ms = 0
            clockRef.current.p1InByo = inByo
            clockRef.current.p1Byo = periodsLeft
            setP1Ms(0)
            setP1InByo(inByo)
            setP1Byo(periodsLeft)
          } else {
            clockRef.current.p2Ms = 0
            clockRef.current.p2InByo = inByo
            clockRef.current.p2Byo = periodsLeft
            setP2Ms(0)
            setP2InByo(inByo)
            setP2Byo(periodsLeft)
          }
          setFlaggedSide(activeSide)
          if (soundOn) playBeep(220, 420)
          return
        }
      }

      if (isP1) {
        clockRef.current.p1Ms = ms
        if (clockRef.current.p1InByo !== inByo) {
          clockRef.current.p1InByo = inByo
          setP1InByo(inByo)
        }
        if (clockRef.current.p1Byo !== periodsLeft) {
          clockRef.current.p1Byo = periodsLeft
          setP1Byo(periodsLeft)
        }
        setP1Ms(ms)
      } else {
        clockRef.current.p2Ms = ms
        if (clockRef.current.p2InByo !== inByo) {
          clockRef.current.p2InByo = inByo
          setP2InByo(inByo)
        }
        if (clockRef.current.p2Byo !== periodsLeft) {
          clockRef.current.p2Byo = periodsLeft
          setP2Byo(periodsLeft)
        }
        setP2Ms(ms)
      }
      if (beepedByo && soundOn) playBeep(880, 90)
    }, 50)
    return () => window.clearInterval(id)
  }, [activeSide, isPaused, flaggedSide, mode, incSec, soundOn])

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target) || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault()
        if (activeSide === null) hitClock('p2') // White/P1 starts first
        else hitClock(activeSide)
      } else if (e.key === 'p' || e.key === 'P') {
        e.preventDefault()
        if (activeSide && !flaggedSide) setIsPaused((v) => !v)
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault()
        handleReset()
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault()
        fullscreen.toggle()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [activeSide, flaggedSide, hitClock, handleReset, fullscreen])

  const stateTone = flaggedSide
    ? 'danger'
    : activeSide && !isPaused
      ? 'accent'
      : 'neutral'

  const stateText = flaggedSide
    ? copy.gameOver
    : !activeSide
      ? copy.ready
      : isPaused
        ? copy.paused
        : copy.running

  const renderPad = (
    side: Side,
    label: string,
    ms: number,
    moves: number,
    inByo: boolean,
    byoLeft: number,
    inFullscreen = false,
  ) => {
    const isActive = activeSide === side && !isPaused && !flaggedSide
    const isPressedDown = activeSide !== null && activeSide !== side && !flaggedSide
    const isFlagged = flaggedSide === side
    const isLow = ms > 0 && ms < 20_000
    const baseTotalMs = inByo
      ? Math.max(1, incSec * 1000)
      : Math.max(1, (side === 'p1' ? p1BaseMin : p2BaseMin) * 60_000)

    return (
      <button
        type="button"
        onClick={() => hitClock(side)}
        disabled={Boolean(flaggedSide) || (activeSide !== null && activeSide !== side)}
        className={cn(
          'group relative flex flex-col items-center justify-between rounded-[var(--pt-radius-card)] border-2 px-5 pt-4 pb-5 text-center transition-all duration-150 select-none',
          inFullscreen
            ? 'h-full min-h-0 p-6 sm:p-8'
            : 'min-h-[300px] lg:min-h-[clamp(360px,calc(100svh-21rem),540px)]',
          isFlagged
            ? 'border-[var(--pt-danger)] bg-[var(--pt-danger)]/10 text-[var(--pt-ink)]'
            : isActive
              ? 'cursor-pointer border-[var(--pt-accent)] bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)] shadow-lg ring-2 ring-[var(--pt-accent)]/20 active:translate-y-0.5'
              : activeSide === null
                ? 'cursor-pointer border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)] hover:border-[var(--pt-accent)]'
                : 'cursor-not-allowed border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-muted)] opacity-65',
        )}
      >
        {/* Physical See-Saw Plunger Indicator Bar */}
        <div className="mb-2 flex w-full flex-col items-center gap-2">
          <div
            aria-hidden="true"
            className={cn(
              'h-2 w-24 rounded-full transition-all duration-150',
              isFlagged
                ? 'bg-[var(--pt-danger)]'
                : isActive
                  ? 'translate-y-0 bg-[var(--pt-accent)] shadow-sm'
                  : isPressedDown
                    ? 'translate-y-1 bg-[var(--pt-border)] opacity-45'
                    : 'bg-[var(--pt-border-strong)]/60 group-hover:bg-[var(--pt-accent)]/60',
            )}
          />
          <div className="flex w-full items-center justify-between text-xs font-semibold">
            <span className={cn(isActive && 'text-[var(--pt-accent)]')}>{label}</span>
            <span className="pt-mono tabular-nums text-[var(--pt-ink-muted)]">
              {copy.moves}: {moves}
            </span>
          </div>
        </div>

        {/* Mechanical Chess Clock Dial + Crisp Digital Readout */}
        <div className="my-2 flex flex-col items-center gap-2.5">
          <ChessClockDial
            ms={ms}
            totalMs={baseTotalMs}
            isActive={isActive}
            isLow={isLow}
            isFlagged={isFlagged}
            inFullscreen={inFullscreen}
          />

          <div>
            <div className="relative inline-flex items-center justify-center">
              <div
                className={cn(
                  'pt-mono font-black leading-none tracking-tight tabular-nums',
                  inFullscreen
                    ? 'text-[clamp(2.6rem,7.5vmin,5rem)]'
                    : 'text-4xl sm:text-5xl',
                  isFlagged || isLow
                    ? 'text-[var(--pt-danger)]'
                    : isActive
                      ? 'text-[var(--pt-ink)]'
                      : 'text-[var(--pt-ink-soft)]',
                )}
              >
                {formatClockMs(ms)}
              </div>
              {incFlash && incFlash.side === side && (
                <span
                  key={incFlash.seq}
                  className="pt-mono pointer-events-none absolute -top-2 left-full ml-2 whitespace-nowrap rounded-full border border-[var(--pt-success)] bg-[var(--pt-surface-elevated)] px-2 py-0.5 text-xs font-bold tabular-nums text-[var(--pt-success)] shadow-sm"
                >
                  {copy.incrementAdded(incFlash.sec)}
                </span>
              )}
            </div>
            {isActive && mode === 'delay' && delayLeftMs > 0 && (
              <div className="mt-1.5 pt-mono text-xs font-bold text-[var(--pt-accent)]">
                {copy.delaying}: {(delayLeftMs / 1000).toFixed(1)}s
              </div>
            )}
            {mode === 'byoyomi' && (
              <div className="mt-1.5 pt-mono text-xs text-[var(--pt-ink-muted)]">
                {copy.byoLeft}: {byoLeft}×{incSec}s {inByo ? '• LIVE' : ''}
              </div>
            )}
          </div>
        </div>

        <div className="text-xs font-semibold uppercase tracking-wider opacity-85">
          {isFlagged ? (
            <span className="inline-flex items-center gap-1 text-[var(--pt-danger)]">
              <Flag className="h-3.5 w-3.5" />
              {copy.flagged}
            </span>
          ) : isActive ? (
            <span className="text-[var(--pt-accent)]">{copy.activeTurn}</span>
          ) : (
            copy.tapToSwitch
          )}
        </div>
      </button>
    )
  }

  return (
    <div className="space-y-3">
      <div
        ref={stageRef}
        className={cn(
          !fullscreen.isFullscreen &&
            'lg:flex lg:min-h-[calc(100svh-12.5rem)] lg:flex-col',
          fullscreen.isFullscreen &&
            'fixed inset-0 z-[9999] flex h-dvh w-screen flex-col items-center justify-center overflow-hidden bg-[var(--pt-bg)] px-[max(1rem,env(safe-area-inset-left))] py-[max(1rem,env(safe-area-inset-top))]',
        )}
      >
        {fullscreen.isFullscreen ? (
          <>
            <div className="flex h-full w-full max-w-6xl flex-col items-center justify-center pb-16">
              <div className="grid h-full w-full gap-4 sm:grid-cols-2">
                {renderPad('p1', copy.player1, p1Ms, movesP1, p1InByo, p1Byo, true)}
                {renderPad('p2', copy.player2, p2Ms, movesP2, p2InByo, p2Byo, true)}
              </div>
            </div>

            <div className="fixed inset-x-0 bottom-[max(1rem,env(safe-area-inset-bottom))] z-20 flex items-center justify-center px-3">
              <div className="pt-panel flex flex-wrap items-center justify-center gap-1.5 px-2.5 py-1.5">
                <ToolButton
                  variant="primary"
                  size="sm"
                  disabled={!activeSide || Boolean(flaggedSide)}
                  onClick={() => setIsPaused((v) => !v)}
                >
                  {isPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                  <span>{isPaused ? copy.resumeBtn : copy.pauseBtn}</span>
                </ToolButton>
                <ToolButton variant="ghost" size="sm" onClick={handleReset}>
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>{copy.resetBtn}</span>
                </ToolButton>
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => setSoundOn((v) => !v)}
                >
                  {soundOn ? (
                    <Volume2 className="h-3.5 w-3.5" />
                  ) : (
                    <VolumeX className="h-3.5 w-3.5" />
                  )}
                  <span>{soundOn ? copy.soundOn : copy.soundOff}</span>
                </ToolButton>
                <ToolButton
                  variant="secondary"
                  size="sm"
                  onClick={fullscreen.toggle}
                >
                  <Minimize2 className="h-3.5 w-3.5" />
                  <span>{copy.exitFullscreen}</span>
                </ToolButton>
              </div>
            </div>
          </>
        ) : (
          <ToolPanel className="lg:flex lg:flex-1 lg:flex-col">
            {/* Compact Single-Row Control Bar */}
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] pb-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <ToolBadge tone="neutral">
                  {copy.modeSummary(mode, p1BaseMin, incSec, byoPeriodsCfg)}
                </ToolBadge>
                <ToolBadge tone={stateTone}>{stateText}</ToolBadge>
                <span className="pt-mono text-xs font-semibold tabular-nums text-[var(--pt-ink-soft)]">
                  {copy.statMoves}: {movesP1 + movesP2}
                </span>
                {flaggedSide && (
                  <ToolBadge tone="success">
                    {flaggedSide === 'p1' ? copy.player2 : copy.player1} 🏆
                  </ToolBadge>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => setSoundOn((v) => !v)}
                  aria-label={soundOn ? copy.soundOn : copy.soundOff}
                >
                  {soundOn ? (
                    <Volume2 className="h-3.5 w-3.5" />
                  ) : (
                    <VolumeX className="h-3.5 w-3.5" />
                  )}
                </ToolButton>
                <ToolButton
                  variant={settingsOpen ? 'secondary' : 'ghost'}
                  size="sm"
                  aria-expanded={settingsOpen}
                  aria-label={copy.settingsBtn}
                  title={copy.settingsBtn}
                  onClick={() => setSettingsOpen((o) => !o)}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                </ToolButton>
                <ToolButton
                  variant="secondary"
                  size="sm"
                  onClick={fullscreen.toggle}
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                  <span>{copy.fullscreen}</span>
                </ToolButton>
              </div>
            </div>

            {/* Progressive Settings Tray (toggled by ⚙ or Custom pill) */}
            {settingsOpen && (
              <div className="mb-4 space-y-3 rounded-[var(--pt-radius-card)] border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="pt-label text-[var(--pt-ink-muted)]">
                    {copy.settingsTitle}
                  </span>
                  <button
                    type="button"
                    aria-label={copy.settingsBtn}
                    onClick={() => setSettingsOpen(false)}
                    className="cursor-pointer rounded-full p-1 text-[var(--pt-ink-muted)] transition-colors hover:text-[var(--pt-ink)]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <ToolField label={copy.modeLabel}>
                    <ToolSelect
                      size="sm"
                      value={mode}
                      onChange={(e) =>
                        resetWith(
                          e.target.value as ClockMode,
                          p1BaseMin,
                          p2BaseMin,
                          incSec,
                          byoPeriodsCfg,
                        )
                      }
                      className="w-full"
                    >
                      <option value="fischer">{copy.modeFischer}</option>
                      <option value="delay">{copy.modeDelay}</option>
                      <option value="byoyomi">{copy.modeByoyomi}</option>
                    </ToolSelect>
                  </ToolField>

                  <ToolField label={copy.p1Minutes}>
                    <ToolInput
                      size="sm"
                      type="number"
                      min={0.5}
                      max={180}
                      step={0.5}
                      value={p1MinDraft}
                      onChange={(e) => {
                        const raw = e.target.value
                        setP1MinDraft(raw)
                        const trimmed = raw.trim()
                        if (trimmed === '') return
                        const parsed = Number(trimmed)
                        if (
                          !Number.isNaN(parsed) &&
                          Number.isFinite(parsed) &&
                          parsed >= 0.5 &&
                          parsed <= 180
                        ) {
                          resetWith(mode, parsed, p2BaseMin, incSec, byoPeriodsCfg, false)
                        }
                      }}
                      onBlur={() => {
                        const trimmed = p1MinDraft.trim()
                        const parsed = trimmed === '' ? Number.NaN : Number(trimmed)
                        const next = Number.isFinite(parsed)
                          ? Math.min(180, Math.max(0.5, parsed))
                          : p1BaseMin
                        setP1MinDraft(String(next))
                        if (next !== p1BaseMin) {
                          resetWith(mode, next, p2BaseMin, incSec, byoPeriodsCfg, false)
                        }
                      }}
                      className="w-full pt-mono"
                    />
                  </ToolField>

                  <ToolField label={copy.p2Minutes}>
                    <ToolInput
                      size="sm"
                      type="number"
                      min={0.5}
                      max={180}
                      step={0.5}
                      value={p2MinDraft}
                      onChange={(e) => {
                        const raw = e.target.value
                        setP2MinDraft(raw)
                        const trimmed = raw.trim()
                        if (trimmed === '') return
                        const parsed = Number(trimmed)
                        if (
                          !Number.isNaN(parsed) &&
                          Number.isFinite(parsed) &&
                          parsed >= 0.5 &&
                          parsed <= 180
                        ) {
                          resetWith(mode, p1BaseMin, parsed, incSec, byoPeriodsCfg, false)
                        }
                      }}
                      onBlur={() => {
                        const trimmed = p2MinDraft.trim()
                        const parsed = trimmed === '' ? Number.NaN : Number(trimmed)
                        const next = Number.isFinite(parsed)
                          ? Math.min(180, Math.max(0.5, parsed))
                          : p2BaseMin
                        setP2MinDraft(String(next))
                        if (next !== p2BaseMin) {
                          resetWith(mode, p1BaseMin, next, incSec, byoPeriodsCfg, false)
                        }
                      }}
                      className="w-full pt-mono"
                    />
                  </ToolField>

                  <ToolField label={copy.incSeconds}>
                    <ToolInput
                      size="sm"
                      type="number"
                      min={0}
                      max={120}
                      value={incSecDraft}
                      onChange={(e) => {
                        const raw = e.target.value
                        setIncSecDraft(raw)
                        const trimmed = raw.trim()
                        if (trimmed === '') return
                        const parsed = Number(trimmed)
                        if (
                          !Number.isNaN(parsed) &&
                          Number.isFinite(parsed) &&
                          parsed >= 0 &&
                          parsed <= 120
                        ) {
                          resetWith(mode, p1BaseMin, p2BaseMin, parsed, byoPeriodsCfg, false)
                        }
                      }}
                      onBlur={() => {
                        const trimmed = incSecDraft.trim()
                        const parsed = trimmed === '' ? Number.NaN : Number(trimmed)
                        const next = Number.isFinite(parsed)
                          ? Math.min(120, Math.max(0, parsed))
                          : incSec
                        setIncSecDraft(String(next))
                        if (next !== incSec) {
                          resetWith(mode, p1BaseMin, p2BaseMin, next, byoPeriodsCfg, false)
                        }
                      }}
                      className="w-full pt-mono"
                    />
                  </ToolField>
                </div>

                <div className="flex flex-wrap items-center gap-4 border-t border-[var(--pt-border-subtle)] pt-3">
                  {mode === 'byoyomi' && (
                    <div className="flex items-center gap-2">
                      <span className="pt-label">{copy.byoPeriodsLabel}</span>
                      <ToolInput
                        size="sm"
                        type="number"
                        min={1}
                        max={10}
                        step={1}
                        value={byoPeriodsDraft}
                        onChange={(e) => {
                          const raw = e.target.value
                          setByoPeriodsDraft(raw)
                          const trimmed = raw.trim()
                          if (trimmed === '') return
                          const parsed = Number(trimmed)
                          if (Number.isInteger(parsed) && parsed >= 1 && parsed <= 10) {
                            resetWith(mode, p1BaseMin, p2BaseMin, incSec, parsed, false)
                          }
                        }}
                        onBlur={() => {
                          const trimmed = byoPeriodsDraft.trim()
                          const parsed = trimmed === '' ? Number.NaN : Number(trimmed)
                          const next = Number.isFinite(parsed)
                            ? Math.min(10, Math.max(1, Math.trunc(parsed)))
                            : byoPeriodsCfg
                          setByoPeriodsDraft(String(next))
                          if (next !== byoPeriodsCfg) {
                            resetWith(mode, p1BaseMin, p2BaseMin, incSec, next, false)
                          }
                        }}
                        className="w-20 pt-mono"
                      />
                    </div>
                  )}
                  <ToolToggle checked={soundOn} onChange={setSoundOn} label={copy.soundLabel} />
                </div>
              </div>
            )}

            {/* Centered Chess Clock Centerpiece */}
            <div className="flex flex-1 flex-col items-center justify-center py-1">
              <div className="grid w-full gap-4 sm:grid-cols-2">
                {renderPad('p1', copy.player1, p1Ms, movesP1, p1InByo, p1Byo)}
                {renderPad('p2', copy.player2, p2Ms, movesP2, p2InByo, p2Byo)}
              </div>

              {/* Primary Transport Row */}
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                <ToolButton
                  variant="primary"
                  disabled={!activeSide || Boolean(flaggedSide)}
                  onClick={() => setIsPaused((v) => !v)}
                  className="min-w-[120px]"
                >
                  {isPaused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
                  <span>{isPaused ? copy.resumeBtn : copy.pauseBtn}</span>
                </ToolButton>
                <ToolButton variant="secondary" onClick={handleReset}>
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>{copy.resetBtn}</span>
                </ToolButton>
              </div>

              {/* Single-Row Quick Time Control Preset Pills */}
              <div className="mt-3.5 flex flex-wrap items-center justify-center gap-1.5">
                {PRESETS.map((p) => {
                  const active =
                    mode === p.mode &&
                    p1BaseMin === p.baseSec / 60 &&
                    p2BaseMin === p.baseSec / 60 &&
                    incSec === p.incSec &&
                    (p.mode !== 'byoyomi' || byoPeriodsCfg === (p.byoPeriods ?? 3))
                  return (
                    <button
                      key={p.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        resetWith(
                          p.mode,
                          p.baseSec / 60,
                          p.baseSec / 60,
                          p.incSec,
                          p.byoPeriods ?? 3,
                        )
                      }
                      className={cn(
                        'pt-mono cursor-pointer rounded-[var(--pt-radius-pill)] border px-3 py-1 text-xs font-semibold tabular-nums transition-all active:scale-95',
                        active
                          ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-accent)]'
                          : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-border-strong)] hover:text-[var(--pt-ink)]',
                      )}
                    >
                      {p.label}
                    </button>
                  )
                })}
                <button
                  type="button"
                  aria-expanded={settingsOpen}
                  onClick={() => setSettingsOpen((o) => !o)}
                  className={cn(
                    'cursor-pointer rounded-[var(--pt-radius-pill)] border px-3 py-1 text-xs font-semibold transition-all',
                    settingsOpen
                      ? 'border-[var(--pt-border-strong)] bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)]'
                      : 'border-dashed border-[var(--pt-border)] text-[var(--pt-ink-muted)] hover:border-[var(--pt-border-strong)] hover:text-[var(--pt-ink)]',
                  )}
                >
                  {copy.customBtn}
                </button>
              </div>
            </div>
          </ToolPanel>
        )}
      </div>

      {/* Shortcuts Hint (outside ToolPanel for a clean first screen) */}
      <p className="px-1 pt-mono text-xs text-[var(--pt-ink-muted)]">
        {copy.shortcutsHint}
      </p>
    </div>
  )
}
