import {
  Download,
  Flag,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolPanel,
  cn,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { ChronographDialStage } from '#/tools/time/ChronographDialStage'
import { playChronoPusher, unlockAudio } from '#/tools/time/soundEngine'
import {
  exportCsvFile,
  formatDurationMs,
  isTypingTarget,
} from '#/tools/time/timeFormat'
import { useFullscreenStage, useWakeLock } from '#/tools/time/useFullscreenWakeLock'

interface LapRecord {
  index: number
  splitMs: number
  totalMs: number
}

type DisplayMode = 'dial' | 'digital'

const COPY: Record<
  LocaleId,
  {
    stageEyebrow: string
    stageTitle: string
    lapsEyebrow: string
    lapsTitle: string
    start: string
    pause: string
    resume: string
    lap: string
    reset: string
    fullscreen: string
    exitFullscreen: string
    exportCsv: string
    copySummary: string
    totalLaps: string
    fastestLap: string
    slowestLap: string
    averageLap: string
    colLap: string
    colSplit: string
    colTotal: string
    colTag: string
    fastestTag: string
    slowestTag: string
    emptyLaps: string
    precisionLabel: string
    ms2: string
    ms3: string
    shortcutsHint: string
    statusRunning: string
    statusPaused: string
    statusReady: string
    currentSplitLabel: string
    modeDial: string
    modeDigital: string
    soundOn: string
    soundOff: string
    dialAriaLabel: string
  }
> = {
  en: {
    stageEyebrow: 'High-Precision Chronograph',
    stageTitle: 'Stopwatch',
    lapsEyebrow: 'Split Records',
    lapsTitle: 'Lap History',
    start: 'Start',
    pause: 'Pause',
    resume: 'Resume',
    lap: 'Lap',
    reset: 'Reset',
    fullscreen: 'Fullscreen',
    exitFullscreen: 'Exit Fullscreen',
    exportCsv: 'Export CSV',
    copySummary: 'Copy Laps',
    totalLaps: 'Total Laps',
    fastestLap: 'Fastest Lap',
    slowestLap: 'Slowest Lap',
    averageLap: 'Average Lap',
    colLap: 'Lap #',
    colSplit: 'Lap Split',
    colTotal: 'Cumulative',
    colTag: 'Note',
    fastestTag: 'Fastest',
    slowestTag: 'Slowest',
    emptyLaps: 'Press Start and hit Lap (or L) to record split times.',
    precisionLabel: 'Precision',
    ms2: '1/100s',
    ms3: '1/1000s',
    shortcutsHint:
      'Shortcuts: Space = Start/Pause · L = Lap · R = Reset · F = Fullscreen',
    statusRunning: 'Running',
    statusPaused: 'Paused',
    statusReady: 'Ready',
    currentSplitLabel: 'Lap',
    modeDial: 'Chrono',
    modeDigital: 'Digital',
    soundOn: 'Sound On',
    soundOff: 'Muted',
    dialAriaLabel: 'Mechanical chronograph stopwatch dial',
  },
  'zh-CN': {
    stageEyebrow: '高精度计时码表',
    stageTitle: '秒表与计圈',
    lapsEyebrow: '分段计次',
    lapsTitle: '计圈记录',
    start: '开始',
    pause: '暂停',
    resume: '继续',
    lap: '计圈',
    reset: '清零',
    fullscreen: '全屏',
    exitFullscreen: '退出全屏',
    exportCsv: '导出 CSV',
    copySummary: '复制记录',
    totalLaps: '总计圈数',
    fastestLap: '最快单圈',
    slowestLap: '最慢单圈',
    averageLap: '平均单圈',
    colLap: '圈次',
    colSplit: '单圈耗时',
    colTotal: '累计时间',
    colTag: '标记',
    fastestTag: '最快',
    slowestTag: '最慢',
    emptyLaps: '点击「开始」后按「计圈」或键盘 L 键记录分段时间。',
    precisionLabel: '精度',
    ms2: '百分秒',
    ms3: '毫秒',
    shortcutsHint:
      '快捷键：空格 = 开始/暂停 · L = 计圈 · R = 清零 · F = 全屏',
    statusRunning: '计时中',
    statusPaused: '已暂停',
    statusReady: '就绪',
    currentSplitLabel: '当前圈',
    modeDial: '码表盘',
    modeDigital: '纯数字',
    soundOn: '按键声开',
    soundOff: '已静音',
    dialAriaLabel: '机械计时码表表盘',
  },
  ja: {
    stageEyebrow: '高精度クロノグラフ',
    stageTitle: 'ストップウォッチ',
    lapsEyebrow: 'スプリット記録',
    lapsTitle: 'ラップ履歴',
    start: '開始',
    pause: '一時停止',
    resume: '再開',
    lap: 'ラップ',
    reset: 'リセット',
    fullscreen: '全画面',
    exitFullscreen: '全画面終了',
    exportCsv: 'CSV 出力',
    copySummary: 'コピー',
    totalLaps: '合計ラップ数',
    fastestLap: '最速ラップ',
    slowestLap: '最遅ラップ',
    averageLap: '平均ラップ',
    colLap: 'ラップ',
    colSplit: 'ラップタイム',
    colTotal: '累計タイム',
    colTag: '判定',
    fastestTag: '最速',
    slowestTag: '最遅',
    emptyLaps:
      '「開始」後に「ラップ」（または L キー）でスプリットを記録します。',
    precisionLabel: '表示精度',
    ms2: '1/100秒',
    ms3: '1/1000秒',
    shortcutsHint:
      'ショートカット：Space = 開始/停止 · L = ラップ · R = リセット · F = 全画面',
    statusRunning: '計測中',
    statusPaused: '一時停止',
    statusReady: '待機中',
    currentSplitLabel: 'ラップ',
    modeDial: 'クロノ',
    modeDigital: 'デジタル',
    soundOn: '音声オン',
    soundOff: 'ミュート',
    dialAriaLabel: '機械式クロノグラフ・ストップウォッチ文字盤',
  },
}

export function StopwatchTool() {
  const copy = useLocalizedCopy(COPY)
  const stageRef = useRef<HTMLDivElement>(null)
  const rafRef = useRef<number | null>(null)
  const startPerfRef = useRef<number>(0)
  const accumulatedRef = useRef<number>(0)
  const hudHideTimerRef = useRef<number | null>(null)
  const hudHoveredRef = useRef(false)
  const hudFocusedRef = useRef(false)

  const [elapsedMs, setElapsedMs] = useState(0)
  const [running, setRunning] = useState(false)
  const [laps, setLaps] = useState<LapRecord[]>([])
  const [threeDigits, setThreeDigits] = useState(false)
  const [displayMode, setDisplayMode] = useState<DisplayMode>('dial')
  const [soundEnabled, setSoundEnabled] = useState(true)
  const [hudVisible, setHudVisible] = useState(true)

  const soundEnabledRef = useRef(soundEnabled)
  soundEnabledRef.current = soundEnabled

  const fullscreen = useFullscreenStage(stageRef)
  useWakeLock(running || fullscreen.isFullscreen)

  const formatTime = useCallback(
    (ms: number) =>
      formatDurationMs(ms, {
        showCentiseconds: !threeDigits,
        showMilliseconds: threeDigits,
      }),
    [threeDigits],
  )

  useEffect(() => {
    if (!running) return
    const tick = () => {
      setElapsedMs(
        accumulatedRef.current + (performance.now() - startPerfRef.current),
      )
      rafRef.current = window.requestAnimationFrame(tick)
    }
    rafRef.current = window.requestAnimationFrame(tick)
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current)
      }
    }
  }, [running])

  // Auto-hiding secondary HUD in pure fullscreen
  const scheduleHudHide = useCallback(() => {
    if (hudHideTimerRef.current !== null) {
      window.clearTimeout(hudHideTimerRef.current)
      hudHideTimerRef.current = null
    }
    if (hudHoveredRef.current || hudFocusedRef.current) return
    hudHideTimerRef.current = window.setTimeout(() => {
      setHudVisible(false)
      hudHideTimerRef.current = null
    }, 2600)
  }, [])

  const revealHud = useCallback(() => {
    setHudVisible(true)
    scheduleHudHide()
  }, [scheduleHudHide])

  useEffect(() => {
    if (!fullscreen.isFullscreen) {
      if (hudHideTimerRef.current !== null) {
        window.clearTimeout(hudHideTimerRef.current)
        hudHideTimerRef.current = null
      }
      hudHoveredRef.current = false
      hudFocusedRef.current = false
      setHudVisible(true)
      return
    }

    revealHud()
    const onMove = () => revealHud()
    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('pointerdown', onMove, { passive: true })
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerdown', onMove)
      if (hudHideTimerRef.current !== null) {
        window.clearTimeout(hudHideTimerRef.current)
        hudHideTimerRef.current = null
      }
    }
  }, [fullscreen.isFullscreen, revealHud])

  const toggleRun = useCallback(() => {
    unlockAudio()
    if (running) {
      const nowElapsed =
        accumulatedRef.current + (performance.now() - startPerfRef.current)
      accumulatedRef.current = nowElapsed
      setElapsedMs(nowElapsed)
      setRunning(false)
      if (soundEnabledRef.current) playChronoPusher('stop', 0.45)
    } else {
      startPerfRef.current = performance.now()
      setRunning(true)
      if (soundEnabledRef.current) playChronoPusher('start', 0.45)
    }
  }, [running])

  const recordLap = useCallback(() => {
    const currentTotal = running
      ? accumulatedRef.current + (performance.now() - startPerfRef.current)
      : elapsedMs
    if (currentTotal <= 0) return
    unlockAudio()
    if (soundEnabledRef.current) playChronoPusher('lap', 0.45)
    setLaps((prev) => {
      const prevTotal = prev.length > 0 ? prev[0].totalMs : 0
      const splitMs = Math.max(0, currentTotal - prevTotal)
      const next: LapRecord = {
        index: prev.length + 1,
        splitMs,
        totalMs: currentTotal,
      }
      return [next, ...prev]
    })
  }, [running, elapsedMs])

  const resetAll = useCallback(() => {
    if (elapsedMs <= 0 && laps.length === 0 && !running) return
    unlockAudio()
    if (soundEnabledRef.current) playChronoPusher('reset', 0.45)
    accumulatedRef.current = 0
    setElapsedMs(0)
    setRunning(false)
    setLaps([])
  }, [elapsedMs, laps.length, running])

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target) || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.code === 'Space') {
        e.preventDefault()
        toggleRun()
      } else if (e.key.toLowerCase() === 'l') {
        e.preventDefault()
        recordLap()
      } else if (e.key.toLowerCase() === 'r') {
        e.preventDefault()
        resetAll()
      } else if (e.key.toLowerCase() === 'f') {
        e.preventDefault()
        fullscreen.toggle()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [toggleRun, recordLap, resetAll, fullscreen])

  const lapStats = useMemo(() => {
    if (laps.length === 0) return null
    let fastest = laps[0]
    let slowest = laps[0]
    let sum = 0
    for (const lap of laps) {
      sum += lap.splitMs
      if (lap.splitMs < fastest.splitMs) fastest = lap
      if (lap.splitMs > slowest.splitMs) slowest = lap
    }
    return {
      fastestId: laps.length >= 2 ? fastest.index : null,
      slowestId: laps.length >= 2 ? slowest.index : null,
      fastestMs: fastest.splitMs,
      slowestMs: slowest.splitMs,
      avgMs: sum / laps.length,
    }
  }, [laps])

  const currentLapSplitMs = useMemo(() => {
    if (elapsedMs <= 0) return 0
    const lastTotal = laps.length > 0 ? laps[0].totalMs : 0
    return Math.max(0, elapsedMs - lastTotal)
  }, [elapsedMs, laps])

  const summaryText = useMemo(() => {
    if (laps.length === 0) return ''
    const ordered = [...laps].reverse()
    return ordered
      .map(
        (l) =>
          `Lap ${String(l.index).padStart(2, '0')} | Split: ${formatTime(l.splitMs)} | Total: ${formatTime(l.totalMs)}`,
      )
      .join('\n')
  }, [laps, formatTime])

  const handleExportCsv = () => {
    if (laps.length === 0) return
    const ordered = [...laps].reverse()
    exportCsvFile('panetool-stopwatch-laps.csv', [
      ['Lap', 'Split', 'Cumulative', 'SplitMs', 'CumulativeMs'],
      ...ordered.map((l) => [
        l.index,
        formatTime(l.splitMs),
        formatTime(l.totalMs),
        Math.round(l.splitMs),
        Math.round(l.totalMs),
      ]),
    ])
  }

  const modeSwitcher = (
    <div className="inline-flex items-center rounded-[var(--pt-radius-pill)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-0.5">
      <button
        type="button"
        aria-pressed={displayMode === 'dial'}
        onClick={() => setDisplayMode('dial')}
        className={cn(
          'cursor-pointer rounded-[var(--pt-radius-pill)] px-2.5 py-1 text-xs font-semibold transition-colors',
          displayMode === 'dial'
            ? 'bg-[var(--pt-ink)] text-[var(--pt-surface-elevated)]'
            : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
        )}
      >
        {copy.modeDial}
      </button>
      <button
        type="button"
        aria-pressed={displayMode === 'digital'}
        onClick={() => setDisplayMode('digital')}
        className={cn(
          'cursor-pointer rounded-[var(--pt-radius-pill)] px-2.5 py-1 text-xs font-semibold transition-colors',
          displayMode === 'digital'
            ? 'bg-[var(--pt-ink)] text-[var(--pt-surface-elevated)]'
            : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
        )}
      >
        {copy.modeDigital}
      </button>
    </div>
  )

  const transportControls = (
    <div className="flex flex-wrap items-center justify-center gap-2.5">
      <ToolButton
        variant="primary"
        onClick={toggleRun}
        className="min-w-[116px]"
      >
        {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
        <span>
          {running ? copy.pause : elapsedMs > 0 ? copy.resume : copy.start}
        </span>
      </ToolButton>

      <ToolButton
        variant="secondary"
        onClick={recordLap}
        disabled={elapsedMs <= 0}
      >
        <Flag className="h-3.5 w-3.5" />
        <span>{copy.lap}</span>
      </ToolButton>

      <ToolButton
        variant="ghost"
        onClick={resetAll}
        disabled={elapsedMs <= 0 && laps.length === 0}
      >
        <RotateCcw className="h-3.5 w-3.5" />
        <span>{copy.reset}</span>
      </ToolButton>
    </div>
  )

  const stageFace =
    displayMode === 'dial' ? (
      <ChronographDialStage
        elapsedMs={elapsedMs}
        currentLapSplitMs={currentLapSplitMs}
        lapCount={laps.length}
        fastestLapMs={lapStats?.fastestMs ?? null}
        lastLapMs={laps.length > 0 ? laps[0].splitMs : null}
        running={running}
        threeDigits={threeDigits}
        isFullscreen={fullscreen.isFullscreen}
        onToggleRun={toggleRun}
        onLap={recordLap}
        onReset={resetAll}
        currentSplitLabel={copy.currentSplitLabel}
        startLabel={copy.start}
        pauseLabel={copy.pause}
        lapLabel={copy.lap}
        resetLabel={copy.reset}
        dialAriaLabel={copy.dialAriaLabel}
      />
    ) : (
      <div className="flex flex-col items-center py-4 sm:py-6">
        <div
          className={cn(
            'pt-mono select-none font-bold leading-none tabular-nums tracking-tight text-[var(--pt-ink)]',
            fullscreen.isFullscreen
              ? 'text-[clamp(3.8rem,15vw,12rem)]'
              : 'text-[clamp(2.8rem,9.5vw,5.8rem)]',
          )}
        >
          {formatTime(elapsedMs)}
        </div>

        {laps.length > 0 && (
          <div className="mt-3 pt-mono text-xs text-[var(--pt-ink-muted)]">
            {copy.currentSplitLabel} #{laps.length + 1}:{' '}
            <span className="font-bold text-[var(--pt-accent)]">
              {formatTime(currentLapSplitMs)}
            </span>
          </div>
        )}
      </div>
    )

  return (
    <div className="space-y-4">
      <div
        ref={stageRef}
        className={cn(
          fullscreen.isFullscreen &&
            'fixed inset-0 z-50 flex flex-col items-center justify-center bg-[var(--pt-bg)] p-4 sm:p-8',
          fullscreen.isFullscreen && !hudVisible && 'cursor-none',
        )}
      >
        {fullscreen.isFullscreen ? (
          <>
            {/* Pure Fullscreen Chronograph Centerpiece */}
            <div className="flex flex-col items-center justify-center gap-5">
              {stageFace}
              {transportControls}
            </div>

            {/* Auto-Hiding Secondary Fullscreen HUD */}
            <div
              aria-hidden={!hudVisible}
              onMouseEnter={() => {
                hudHoveredRef.current = true
                if (hudHideTimerRef.current !== null) {
                  window.clearTimeout(hudHideTimerRef.current)
                  hudHideTimerRef.current = null
                }
              }}
              onMouseLeave={() => {
                hudHoveredRef.current = false
                scheduleHudHide()
              }}
              onFocusCapture={() => {
                hudFocusedRef.current = true
                setHudVisible(true)
                if (hudHideTimerRef.current !== null) {
                  window.clearTimeout(hudHideTimerRef.current)
                  hudHideTimerRef.current = null
                }
              }}
              onBlurCapture={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                  hudFocusedRef.current = false
                  scheduleHudHide()
                }
              }}
              className={cn(
                'fixed inset-x-0 bottom-[max(1rem,env(safe-area-inset-bottom))] z-20 flex items-center justify-center px-3 transition-opacity duration-300',
                hudVisible ? 'opacity-100' : 'pointer-events-none opacity-0',
              )}
            >
              <div className="pt-panel flex flex-wrap items-center justify-center gap-1.5 px-2.5 py-1.5">
                {modeSwitcher}
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => setThreeDigits((v) => !v)}
                >
                  {copy.precisionLabel}: {threeDigits ? copy.ms3 : copy.ms2}
                </ToolButton>
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => setSoundEnabled((v) => !v)}
                >
                  {soundEnabled ? (
                    <Volume2 className="h-3.5 w-3.5" />
                  ) : (
                    <VolumeX className="h-3.5 w-3.5" />
                  )}
                  <span>{soundEnabled ? copy.soundOn : copy.soundOff}</span>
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
          <ToolPanel
            eyebrow={copy.stageEyebrow}
            title={copy.stageTitle}
            actions={
              <div className="flex flex-wrap items-center gap-2">
                <ToolBadge tone={running ? 'accent' : 'neutral'}>
                  {running
                    ? copy.statusRunning
                    : elapsedMs > 0
                      ? copy.statusPaused
                      : copy.statusReady}
                </ToolBadge>
                {modeSwitcher}
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => setThreeDigits((v) => !v)}
                >
                  {copy.precisionLabel}: {threeDigits ? copy.ms3 : copy.ms2}
                </ToolButton>
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => setSoundEnabled((v) => !v)}
                >
                  {soundEnabled ? (
                    <Volume2 className="h-3.5 w-3.5" />
                  ) : (
                    <VolumeX className="h-3.5 w-3.5" />
                  )}
                  <span>{soundEnabled ? copy.soundOn : copy.soundOff}</span>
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
            }
          >
            <div className="flex flex-col items-center py-3 sm:py-5">
              {stageFace}

              <div className="mt-6">{transportControls}</div>

              <p className="mt-4 pt-mono text-center text-xs text-[var(--pt-ink-muted)]">
                {copy.shortcutsHint}
              </p>
            </div>

            <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <StatTile label={copy.totalLaps} value={laps.length} />
              <StatTile
                label={copy.fastestLap}
                value={lapStats ? formatTime(lapStats.fastestMs) : '—'}
              />
              <StatTile
                label={copy.slowestLap}
                value={lapStats ? formatTime(lapStats.slowestMs) : '—'}
              />
              <StatTile
                label={copy.averageLap}
                value={lapStats ? formatTime(lapStats.avgMs) : '—'}
              />
            </div>
          </ToolPanel>
        )}
      </div>

      {/* Lap History Table */}
      <ToolPanel
        eyebrow={copy.lapsEyebrow}
        title={copy.lapsTitle}
        actions={
          laps.length > 0 ? (
            <div className="flex items-center gap-2">
              <CopyButton value={summaryText} label={copy.copySummary} />
              <ToolButton variant="secondary" size="sm" onClick={handleExportCsv}>
                <Download className="h-3.5 w-3.5" />
                <span>{copy.exportCsv}</span>
              </ToolButton>
            </div>
          ) : undefined
        }
      >
        {laps.length === 0 ? (
          <p className="py-6 text-center text-xs text-[var(--pt-ink-muted)]">
            {copy.emptyLaps}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left pt-mono text-xs">
              <thead>
                <tr className="border-b border-[var(--pt-border)] text-[var(--pt-ink-muted)]">
                  <th className="py-2 pr-3 font-semibold">{copy.colLap}</th>
                  <th className="py-2 pr-3 font-semibold">{copy.colSplit}</th>
                  <th className="py-2 pr-3 font-semibold">{copy.colTotal}</th>
                  <th className="py-2 font-semibold">{copy.colTag}</th>
                </tr>
              </thead>
              <tbody>
                {laps.map((lap) => {
                  const isFastest = lapStats?.fastestId === lap.index
                  const isSlowest = lapStats?.slowestId === lap.index
                  return (
                    <tr
                      key={lap.index}
                      className="border-b border-[var(--pt-border-subtle)] last:border-b-0"
                    >
                      <td className="py-2.5 pr-3 font-bold">
                        #{String(lap.index).padStart(2, '0')}
                      </td>
                      <td className="py-2.5 pr-3 font-bold tabular-nums">
                        {formatTime(lap.splitMs)}
                      </td>
                      <td className="py-2.5 pr-3 tabular-nums text-[var(--pt-ink-soft)]">
                        {formatTime(lap.totalMs)}
                      </td>
                      <td className="py-2.5">
                        {isFastest && (
                          <ToolBadge tone="success">{copy.fastestTag}</ToolBadge>
                        )}
                        {isSlowest && (
                          <ToolBadge tone="danger">{copy.slowestTag}</ToolBadge>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </ToolPanel>
    </div>
  )
}
