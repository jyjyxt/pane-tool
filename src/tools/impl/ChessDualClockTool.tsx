import {
  Flag,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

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
    presetsLabel: string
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
    statMode: string
    statMoves: string
    statState: string
    statWinner: string
    ready: string
    running: string
    paused: string
    gameOver: string
  }
> = {
  en: {
    settingsTitle: 'Time Control & Handicap Settings',
    presetsLabel: 'Quick Presets',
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
    shortcutsHint: 'Space / Enter = Hit clock · P = Pause/Resume · R = Reset',
    player1: 'White / Player 1',
    player2: 'Black / Player 2',
    statMode: 'Time Control',
    statMoves: 'Total Moves',
    statState: 'Clock State',
    statWinner: 'Flag Status',
    ready: 'Ready',
    running: 'Running',
    paused: 'Paused',
    gameOver: 'Flag Fallen',
  },
  'zh-CN': {
    settingsTitle: '时限规则与让子时间配置',
    presetsLabel: '常用比赛预设',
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
    shortcutsHint: '快捷键：Space / Enter 拍钟换手 · P 暂停/继续 · R 重置',
    player1: '白方 / 玩家 1',
    player2: '黑方 / 玩家 2',
    statMode: '计时制式',
    statMoves: '总回合步数',
    statState: '棋钟状态',
    statWinner: '超时状态',
    ready: '就绪',
    running: '计时中',
    paused: '已暂停',
    gameOver: '超时结束',
  },
  ja: {
    settingsTitle: '持ち時間・ハンデ設定',
    presetsLabel: '定番プリセット',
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
    shortcutsHint: 'Space / Enter = 切替 · P = 一時停止 · R = リセット',
    player1: '先手 / Player 1',
    player2: '後手 / Player 2',
    statMode: '計測方式',
    statMoves: '合計手数',
    statState: '状態',
    statWinner: '切れ負け',
    ready: '待機中',
    running: '計測中',
    paused: '一時停止',
    gameOver: '時間切れ',
  },
}

export function ChessDualClockTool() {
  const copy = useLocalizedCopy(COPY)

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
      if (pressedSide === 'p1') {
        setMovesP1((c) => c + 1)
        if (mode === 'fischer' && incSec > 0) {
          clockRef.current.p1Ms += incSec * 1000
          setP1Ms(clockRef.current.p1Ms)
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
      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault()
        if (activeSide === null) hitClock('p2') // White/P1 starts first
        else hitClock(activeSide)
      } else if (e.key === 'p' || e.key === 'P') {
        if (activeSide && !flaggedSide) setIsPaused((v) => !v)
      } else if (e.key === 'r' || e.key === 'R') {
        handleReset()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [activeSide, flaggedSide, hitClock, handleReset])

  const renderPad = (
    side: Side,
    label: string,
    ms: number,
    moves: number,
    inByo: boolean,
    byoLeft: number,
  ) => {
    const isActive = activeSide === side && !isPaused && !flaggedSide
    const isFlagged = flaggedSide === side
    const isLow = ms > 0 && ms < 20_000

    return (
      <button
        type="button"
        onClick={() => hitClock(side)}
        disabled={Boolean(flaggedSide) || (activeSide !== null && activeSide !== side)}
        className={`flex min-h-[220px] flex-col items-center justify-between rounded-[var(--pt-radius-card)] border-2 p-6 text-center transition-all select-none ${
          isFlagged
            ? 'border-[var(--pt-danger)] bg-[var(--pt-danger)]/15'
            : isActive
              ? 'cursor-pointer border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)] shadow-lg'
              : activeSide === null
                ? 'cursor-pointer border-[var(--pt-border)] bg-[var(--pt-surface-alt)] hover:border-[var(--pt-accent)]'
                : 'cursor-not-allowed border-[var(--pt-border)] bg-[var(--pt-surface-alt)] opacity-60'
        }`}
      >
        <div className="flex w-full items-center justify-between text-xs font-semibold">
          <span>{label}</span>
          <span className="pt-mono">
            {copy.moves}: {moves}
          </span>
        </div>

        <div className="my-4">
          <div
            className={`pt-mono text-5xl font-black tracking-tight tabular-nums sm:text-6xl ${
              isFlagged ? 'text-[var(--pt-danger)]' : isLow && !isActive ? 'text-[var(--pt-danger)]' : ''
            }`}
          >
            {formatClockMs(ms)}
          </div>
          {isActive && mode === 'delay' && delayLeftMs > 0 && (
            <div className="mt-2 pt-mono text-xs font-bold opacity-90">
              {copy.delaying}: {(delayLeftMs / 1000).toFixed(1)}s
            </div>
          )}
          {mode === 'byoyomi' && (
            <div className="mt-2 pt-mono text-xs opacity-85">
              {copy.byoLeft}: {byoLeft}×{incSec}s {inByo ? '• LIVE' : ''}
            </div>
          )}
        </div>

        <div className="text-xs font-semibold uppercase tracking-wider opacity-85">
          {isFlagged ? (
            <span className="inline-flex items-center gap-1 text-[var(--pt-danger)]">
              <Flag className="h-3.5 w-3.5" />
              {copy.flagged}
            </span>
          ) : isActive ? (
            copy.activeTurn
          ) : (
            copy.tapToSwitch
          )}
        </div>
      </button>
    )
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label={copy.statMode} value={`${p1BaseMin}+${incSec} ${mode}`} />
        <StatTile label={copy.statMoves} value={movesP1 + movesP2} />
        <StatTile
          label={copy.statState}
          value={
            flaggedSide
              ? copy.gameOver
              : !activeSide
                ? copy.ready
                : isPaused
                  ? copy.paused
                  : copy.running
          }
        />
        <StatTile
          label={copy.statWinner}
          value={
            flaggedSide === 'p1'
              ? `${copy.player2} 🏆`
              : flaggedSide === 'p2'
                ? `${copy.player1} 🏆`
                : '—'
          }
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {renderPad('p1', copy.player1, p1Ms, movesP1, p1InByo, p1Byo)}
        {renderPad('p2', copy.player2, p2Ms, movesP2, p2InByo, p2Byo)}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <ToolButton
            size="sm"
            variant="primary"
            disabled={!activeSide || Boolean(flaggedSide)}
            onClick={() => setIsPaused((v) => !v)}
          >
            {isPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
            {isPaused ? copy.resumeBtn : copy.pauseBtn}
          </ToolButton>
          <ToolButton size="sm" variant="secondary" onClick={handleReset}>
            <RotateCcw className="h-3.5 w-3.5" />
            {copy.resetBtn}
          </ToolButton>
          <ToolButton size="sm" variant="ghost" onClick={() => setSoundOn((v) => !v)}>
            {soundOn ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
          </ToolButton>
        </div>
        <span className="text-xs text-[var(--pt-ink-muted)]">{copy.shortcutsHint}</span>
      </div>

      <ToolPanel title={copy.settingsTitle}>
        <div className="mb-4 flex flex-wrap gap-1.5">
          {PRESETS.map((p) => (
            <ToolButton
              key={p.id}
              size="sm"
              variant={
                mode === p.mode && p1BaseMin === p.baseSec / 60 && incSec === p.incSec
                  ? 'primary'
                  : 'ghost'
              }
              onClick={() =>
                resetWith(p.mode, p.baseSec / 60, p.baseSec / 60, p.incSec, p.byoPeriods ?? 3)
              }
            >
              {p.label}
            </ToolButton>
          ))}
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <ToolField label={copy.modeLabel}>
            <ToolSelect
              value={mode}
              onChange={(e) => resetWith(e.target.value as ClockMode, p1BaseMin, p2BaseMin, incSec, byoPeriodsCfg)}
              className="w-full"
            >
              <option value="fischer">{copy.modeFischer}</option>
              <option value="delay">{copy.modeDelay}</option>
              <option value="byoyomi">{copy.modeByoyomi}</option>
            </ToolSelect>
          </ToolField>

          <ToolField label={copy.p1Minutes}>
            <ToolInput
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
                if (!Number.isNaN(parsed) && Number.isFinite(parsed) && parsed >= 0.5 && parsed <= 180) {
                  resetWith(mode, parsed, p2BaseMin, incSec, byoPeriodsCfg, false)
                }
              }}
              onBlur={() => {
                const trimmed = p1MinDraft.trim()
                const parsed = trimmed === '' ? Number.NaN : Number(trimmed)
                const next = Number.isFinite(parsed) ? Math.min(180, Math.max(0.5, parsed)) : p1BaseMin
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
                if (!Number.isNaN(parsed) && Number.isFinite(parsed) && parsed >= 0.5 && parsed <= 180) {
                  resetWith(mode, p1BaseMin, parsed, incSec, byoPeriodsCfg, false)
                }
              }}
              onBlur={() => {
                const trimmed = p2MinDraft.trim()
                const parsed = trimmed === '' ? Number.NaN : Number(trimmed)
                const next = Number.isFinite(parsed) ? Math.min(180, Math.max(0.5, parsed)) : p2BaseMin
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
                if (!Number.isNaN(parsed) && Number.isFinite(parsed) && parsed >= 0 && parsed <= 120) {
                  resetWith(mode, p1BaseMin, p2BaseMin, parsed, byoPeriodsCfg, false)
                }
              }}
              onBlur={() => {
                const trimmed = incSecDraft.trim()
                const parsed = trimmed === '' ? Number.NaN : Number(trimmed)
                const next = Number.isFinite(parsed) ? Math.min(120, Math.max(0, parsed)) : incSec
                setIncSecDraft(String(next))
                if (next !== incSec) {
                  resetWith(mode, p1BaseMin, p2BaseMin, next, byoPeriodsCfg, false)
                }
              }}
              className="w-full pt-mono"
            />
          </ToolField>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-[var(--pt-border-subtle)] pt-3.5">
          {mode === 'byoyomi' && (
            <div className="flex items-center gap-2">
              <span className="pt-label">{copy.byoPeriodsLabel}</span>
              <ToolInput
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
                className="w-20 pt-mono text-xs"
              />
            </div>
          )}
          <ToolToggle checked={soundOn} onChange={setSoundOn} label={copy.soundLabel} />
          <ToolBadge tone="neutral">100% Offline Precision Timer</ToolBadge>
        </div>
      </ToolPanel>
    </div>
  )
}
