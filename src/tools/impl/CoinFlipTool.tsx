import {
  Coins,
  Maximize2,
  Minimize2,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  cn,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { randomBool } from '#/tools/random/randomEngine'
import { playCoinFlipSound } from '#/tools/random/randomSound'
import { isTypingTarget } from '#/tools/time/timeFormat'
import { useFullscreenStage } from '#/tools/time/useFullscreenWakeLock'

type CoinSide = 'heads' | 'tails'

const COPY: Record<
  LocaleId,
  {
    configTitle: string
    settingsBtn: string
    statsTitle: string
    flipOnce: string
    flipping: string
    flipN: (n: number) => string
    headsDefault: string
    tailsDefault: string
    headsLabelInput: string
    tailsLabelInput: string
    presetClassic: string
    presetYesNo: string
    presetDoSkip: string
    totalFlips: string
    headsCount: string
    tailsCount: string
    longestStreak: string
    recentSequence: string
    resetStats: string
    soundOn: string
    soundOff: string
    fullscreen: string
    exitFullscreen: string
    prompt: string
    shortcutHint: string
    copyStats: string
  }
> = {
  en: {
    configTitle: 'Custom Coin Labels',
    settingsBtn: 'Coin Settings',
    statsTitle: 'Session Statistics',
    flipOnce: 'Flip Coin',
    flipping: 'Flipping…',
    flipN: (n) => `×${n}`,
    headsDefault: 'HEADS',
    tailsDefault: 'TAILS',
    headsLabelInput: 'Side A Label',
    tailsLabelInput: 'Side B Label',
    presetClassic: 'Heads / Tails',
    presetYesNo: 'Yes / No',
    presetDoSkip: 'Do It / Skip',
    totalFlips: 'Total Flips',
    headsCount: 'Side A',
    tailsCount: 'Side B',
    longestStreak: 'Best Streak',
    recentSequence: 'Recent Tosses',
    resetStats: 'Reset',
    soundOn: 'Sound On',
    soundOff: 'Muted',
    fullscreen: 'Fullscreen',
    exitFullscreen: 'Exit',
    prompt: 'Click the coin or press Space to toss.',
    shortcutHint: 'Space = Flip Coin · F = Fullscreen',
    copyStats: 'Copy',
  },
  'zh-CN': {
    configTitle: '自定义正反面文字',
    settingsBtn: '硬币设置',
    statsTitle: '概率统计与记录',
    flipOnce: '抛硬币',
    flipping: '翻转中…',
    flipN: (n) => `连抛 ${n}`,
    headsDefault: '正面',
    tailsDefault: '反面',
    headsLabelInput: 'A 面文字',
    tailsLabelInput: 'B 面文字',
    presetClassic: '正面 / 反面',
    presetYesNo: '是 / 否',
    presetDoSkip: '去 / 不去',
    totalFlips: '总次数',
    headsCount: 'A 面次数',
    tailsCount: 'B 面次数',
    longestStreak: '最长连续',
    recentSequence: '最近抛掷序列',
    resetStats: '清空',
    soundOn: '音效开',
    soundOff: '静音',
    fullscreen: '全屏',
    exitFullscreen: '退出全屏',
    prompt: '点击硬币或按空格键立即抛掷。',
    shortcutHint: 'Space = 抛一次 · F = 全屏',
    copyStats: '复制',
  },
  ja: {
    configTitle: 'カスタムラベル設定',
    settingsBtn: 'コイン設定',
    statsTitle: 'セッション統計',
    flipOnce: 'コインを投げる',
    flipping: '回転中…',
    flipN: (n) => `×${n}`,
    headsDefault: '表',
    tailsDefault: '裏',
    headsLabelInput: '表ラベル',
    tailsLabelInput: '裏ラベル',
    presetClassic: '表 / 裏',
    presetYesNo: 'YES / NO',
    presetDoSkip: 'やる / やめる',
    totalFlips: '合計回数',
    headsCount: '表の回数',
    tailsCount: '裏の回数',
    longestStreak: '最大連続',
    recentSequence: '直近の結果',
    resetStats: 'リセット',
    soundOn: '効果音オン',
    soundOff: 'ミュート',
    fullscreen: '全画面',
    exitFullscreen: '終了',
    prompt: 'コインをクリックするか Space キーでトスします。',
    shortcutHint: 'Space = コイントス · F = 全画面',
    copyStats: 'コピー',
  },
}

export function CoinFlipTool() {
  const copy = useLocalizedCopy(COPY)
  const stageRef = useRef<HTMLDivElement>(null)
  const fullscreen = useFullscreenStage(stageRef)

  const [headsLabel, setHeadsLabel] = useState(copy.headsDefault)
  const [tailsLabel, setTailsLabel] = useState(copy.tailsDefault)
  const [side, setSide] = useState<CoinSide>('heads')
  const [hasFlipped, setHasFlipped] = useState(false)
  const [flipping, setFlipping] = useState(false)
  const [spinDeg, setSpinDeg] = useState(0)
  const [muted, setMuted] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [headsTotal, setHeadsTotal] = useState(0)
  const [tailsTotal, setTailsTotal] = useState(0)
  const [bestStreak, setBestStreak] = useState(0)
  const [recent, setRecent] = useState<CoinSide[]>([])
  const streakRef = useRef<{ side: CoinSide | null; count: number; best: number }>({
    side: null,
    count: 0,
    best: 0,
  })
  const timerRef = useRef<number | null>(null)

  const flipOnce = useCallback(() => {
    if (flipping) return
    const result: CoinSide = randomBool(0.5) ? 'heads' : 'tails'
    playCoinFlipSound(muted)
    setFlipping(true)
    setSpinDeg((prev) => prev + 720 + (result === 'heads' ? 0 : 180))

    if (timerRef.current) window.clearTimeout(timerRef.current)
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null
      const prevStreak = streakRef.current
      const nextCount = prevStreak.side === result ? prevStreak.count + 1 : 1
      const nextBest = Math.max(prevStreak.best, nextCount)
      streakRef.current = { side: result, count: nextCount, best: nextBest }

      setSide(result)
      setHasFlipped(true)
      setFlipping(false)
      if (result === 'heads') setHeadsTotal((n) => n + 1)
      else setTailsTotal((n) => n + 1)
      setBestStreak(nextBest)
      setRecent((prev) => [result, ...prev.slice(0, 59)])
    }, 340)
  }, [flipping, muted])

  const flipBatch = useCallback(
    (times: number) => {
      if (timerRef.current) {
        window.clearTimeout(timerRef.current)
        timerRef.current = null
      }
      setFlipping(false)
      playCoinFlipSound(muted)
      let addHeads = 0
      let addTails = 0
      let last: CoinSide = side
      const batchRecent: CoinSide[] = []
      let runSide = streakRef.current.side
      let runLen = streakRef.current.count
      let maxRun = streakRef.current.best

      for (let i = 0; i < times; i++) {
        const res: CoinSide = randomBool(0.5) ? 'heads' : 'tails'
        if (res === 'heads') addHeads++
        else addTails++
        last = res
        if (i >= times - 60) batchRecent.unshift(res)
        if (runSide === res) {
          runLen++
        } else {
          runSide = res
          runLen = 1
        }
        if (runLen > maxRun) maxRun = runLen
      }

      streakRef.current = { side: runSide, count: runLen, best: maxRun }
      setSide(last)
      setHasFlipped(true)
      setHeadsTotal((n) => n + addHeads)
      setTailsTotal((n) => n + addTails)
      setBestStreak(maxRun)
      setRecent((prev) => [...batchRecent, ...prev].slice(0, 60))
    },
    [muted, side],
  )

  const resetAll = useCallback(() => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current)
      timerRef.current = null
    }
    streakRef.current = { side: null, count: 0, best: 0 }
    setFlipping(false)
    setHeadsTotal(0)
    setTailsTotal(0)
    setBestStreak(0)
    setRecent([])
    setHasFlipped(false)
  }, [])

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current)
    }
  }, [])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isTypingTarget(event.target) || event.metaKey || event.ctrlKey || event.altKey) {
        return
      }
      if (event.code === 'Space') {
        event.preventDefault()
        flipOnce()
      } else if (event.key.toLowerCase() === 'f') {
        event.preventDefault()
        fullscreen.toggle()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [flipOnce, fullscreen])

  const total = headsTotal + tailsTotal
  const headsPct = total > 0 ? ((headsTotal / total) * 100).toFixed(1) : '50.0'
  const tailsPct = total > 0 ? ((tailsTotal / total) * 100).toFixed(1) : '50.0'

  const summaryText = useMemo(
    () =>
      `Total: ${total} | ${headsLabel}: ${headsTotal} (${headsPct}%) | ${tailsLabel}: ${tailsTotal} (${tailsPct}%) | Best Streak: ${bestStreak}`,
    [bestStreak, headsLabel, headsPct, headsTotal, tailsLabel, tailsPct, tailsTotal, total],
  )

  const activeText =
    side === 'heads' ? headsLabel || copy.headsDefault : tailsLabel || copy.tailsDefault

  const doSkipParts = copy.presetDoSkip.split(' / ')

  const coinCenterpiece = (
    <div className="flex w-full max-w-xl flex-col items-center py-2">
      <button
        type="button"
        onClick={flipOnce}
        className={cn(
          'group relative flex cursor-pointer items-center justify-center rounded-full border-4 transition-transform duration-300 focus:outline-none',
          fullscreen.isFullscreen
            ? 'h-[min(320px,42dvh)] w-[min(320px,42dvh)]'
            : 'h-44 w-44 sm:h-52 sm:w-52 lg:h-[clamp(210px,calc(100svh-28rem),280px)] lg:w-[clamp(210px,calc(100svh-28rem),280px)]',
        )}
        style={{
          borderColor: side === 'heads' ? 'var(--pt-accent)' : 'var(--pt-accent-2)',
          background:
            side === 'heads' ? 'var(--pt-surface-elevated)' : 'var(--pt-surface)',
          transform: `perspective(600px) rotateY(${flipping ? spinDeg : 0}deg) scale(${flipping ? 1.08 : 1})`,
        }}
        aria-label={copy.flipOnce}
      >
        <div
          className="flex h-[82%] w-[82%] flex-col items-center justify-center rounded-full border-2 border-dashed px-4 text-center"
          style={{
            borderColor: side === 'heads' ? 'var(--pt-accent)' : 'var(--pt-accent-2)',
          }}
        >
          <Coins
            className="mb-1.5 h-6 w-6 opacity-75"
            style={{
              color: side === 'heads' ? 'var(--pt-accent)' : 'var(--pt-accent-2)',
            }}
          />
          <span className="pt-display break-words text-2xl font-extrabold tracking-wide text-[var(--pt-ink)] sm:text-3xl">
            {activeText}
          </span>
        </div>
      </button>

      <div className="mt-5 flex min-h-[28px] items-center justify-center text-center">
        {hasFlipped ? (
          <ToolBadge tone={side === 'heads' ? 'accent' : 'accent2'}>
            {activeText}
          </ToolBadge>
        ) : (
          <p className="text-xs text-[var(--pt-ink-muted)]">{copy.prompt}</p>
        )}
      </div>

      {/* Live Ratio Bar (appears once tossing starts) */}
      {total > 0 && (
        <div className="mt-4 w-full max-w-sm space-y-1">
          <div className="flex justify-between pt-mono text-[11px] font-semibold tabular-nums text-[var(--pt-ink-muted)]">
            <span>
              {headsLabel || copy.headsCount} {headsPct}%
            </span>
            <span>
              {tailsLabel || copy.tailsCount} {tailsPct}%
            </span>
          </div>
          <div className="flex h-2.5 w-full overflow-hidden rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]">
            <div
              className="h-full transition-all duration-300"
              style={{
                width: `${(headsTotal / total) * 100}%`,
                backgroundColor: 'var(--pt-accent)',
              }}
            />
            <div
              className="h-full transition-all duration-300"
              style={{
                width: `${(tailsTotal / total) * 100}%`,
                backgroundColor: 'var(--pt-accent-2)',
              }}
            />
          </div>
        </div>
      )}

      {/* Primary Flip Action + Quick Batch Toss Pills */}
      <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
        <ToolButton
          variant="primary"
          onClick={flipOnce}
          disabled={flipping}
          className="min-w-[160px]"
        >
          <Sparkles className="h-4 w-4" />
          <span>{flipping ? copy.flipping : copy.flipOnce}</span>
        </ToolButton>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
        {[10, 50, 100, 1000].map((n) => (
          <button
            key={n}
            type="button"
            disabled={flipping}
            onClick={() => flipBatch(n)}
            className="pt-mono cursor-pointer rounded-[var(--pt-radius-pill)] border border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] px-2.5 py-1 text-xs font-semibold text-[var(--pt-ink-soft)] transition-all hover:border-[var(--pt-border-strong)] hover:text-[var(--pt-ink)] active:scale-95 disabled:opacity-50"
          >
            {copy.flipN(n)}
          </button>
        ))}
      </div>
    </div>
  )

  return (
    <div className="space-y-3">
      <div
        ref={stageRef}
        className={cn(
          !fullscreen.isFullscreen &&
            'lg:flex lg:min-h-[calc(100svh-11rem)] lg:flex-col',
          fullscreen.isFullscreen &&
            'fixed inset-0 z-[9999] flex h-dvh w-screen flex-col items-center justify-center overflow-hidden bg-[var(--pt-bg)] px-[max(1rem,env(safe-area-inset-left))] py-[max(1rem,env(safe-area-inset-top))]',
        )}
      >
        {fullscreen.isFullscreen ? (
          <>
            <div className="fixed top-[max(1rem,env(safe-area-inset-top))] right-[max(1rem,env(safe-area-inset-right))] z-20 flex items-center gap-1.5">
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => setMuted((m) => !m)}
                aria-label={muted ? copy.soundOff : copy.soundOn}
              >
                {muted ? (
                  <VolumeX className="h-3.5 w-3.5" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5" />
                )}
              </ToolButton>
              <ToolButton variant="secondary" size="sm" onClick={fullscreen.toggle}>
                <Minimize2 className="h-3.5 w-3.5" />
                <span>{copy.exitFullscreen}</span>
              </ToolButton>
            </div>
            {coinCenterpiece}
          </>
        ) : (
          <ToolPanel className="lg:flex lg:flex-1 lg:flex-col">
            {/* Compact Single-Row Control Bar */}
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] pb-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center rounded-[var(--pt-radius-pill)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-0.5">
                  {(
                    [
                      [copy.presetClassic, copy.headsDefault, copy.tailsDefault],
                      [copy.presetYesNo, 'YES', 'NO'],
                      [copy.presetDoSkip, doSkipParts[0] ?? 'Do It', doSkipParts[1] ?? 'Skip'],
                    ] as const
                  ).map(([label, a, b]) => {
                    const active = headsLabel === a && tailsLabel === b
                    return (
                      <button
                        key={label}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          setHeadsLabel(a)
                          setTailsLabel(b)
                        }}
                        className={cn(
                          'cursor-pointer rounded-[var(--pt-radius-pill)] px-2.5 py-1 text-xs font-semibold transition-colors',
                          active
                            ? 'bg-[var(--pt-ink)] text-[var(--pt-surface-elevated)]'
                            : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                        )}
                      >
                        {label}
                      </button>
                    )
                  })}
                </div>

                {total > 0 && (
                  <span className="hidden pt-mono text-xs tabular-nums text-[var(--pt-ink-muted)] xl:inline">
                    {total} · {headsTotal}/{tailsTotal} · {copy.longestStreak} {bestStreak}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {total > 0 && (
                  <>
                    <CopyButton value={summaryText} label={copy.copyStats} />
                    <ToolButton variant="ghost" size="sm" onClick={resetAll}>
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>{copy.resetStats}</span>
                    </ToolButton>
                  </>
                )}
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => setMuted((m) => !m)}
                  aria-label={muted ? copy.soundOff : copy.soundOn}
                  title={muted ? copy.soundOff : copy.soundOn}
                >
                  {muted ? (
                    <VolumeX className="h-3.5 w-3.5" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5" />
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
                <ToolButton variant="secondary" size="sm" onClick={fullscreen.toggle}>
                  <Maximize2 className="h-3.5 w-3.5" />
                  <span>{copy.fullscreen}</span>
                </ToolButton>
              </div>
            </div>

            {/* Progressive Settings Tray (Custom Side A / Side B Labels) */}
            {settingsOpen && (
              <div className="mb-4 space-y-3 rounded-[var(--pt-radius-card)] border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="pt-label text-[var(--pt-ink-muted)]">
                    {copy.configTitle}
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

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <ToolField label={copy.headsLabelInput}>
                    <ToolInput
                      size="sm"
                      value={headsLabel}
                      onChange={(e) => setHeadsLabel(e.target.value)}
                      maxLength={24}
                    />
                  </ToolField>
                  <ToolField label={copy.tailsLabelInput}>
                    <ToolInput
                      size="sm"
                      value={tailsLabel}
                      onChange={(e) => setTailsLabel(e.target.value)}
                      maxLength={24}
                    />
                  </ToolField>
                </div>
              </div>
            )}

            {/* Centered Coin Stage */}
            <div className="flex flex-col items-center lg:my-auto">
              {coinCenterpiece}
            </div>
          </ToolPanel>
        )}
      </div>

      {/* Shortcut Hint (outside the tool panel for a distraction-free first screen) */}
      <p className="px-1 text-center pt-mono text-xs text-[var(--pt-ink-muted)]">
        {copy.shortcutHint}
      </p>

      {/* Session Statistics & Recent Sequence (shown once flipping begins) */}
      {total > 0 && (
        <ToolPanel
          title={copy.statsTitle}
          actions={
            <div className="flex items-center gap-2">
              <CopyButton value={summaryText} label={copy.copyStats} />
              <ToolButton variant="ghost" size="sm" onClick={resetAll}>
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{copy.resetStats}</span>
              </ToolButton>
            </div>
          }
        >
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatTile label={copy.totalFlips} value={total} />
            <StatTile
              label={headsLabel || copy.headsCount}
              value={headsTotal}
              sub={`${headsPct}%`}
            />
            <StatTile
              label={tailsLabel || copy.tailsCount}
              value={tailsTotal}
              sub={`${tailsPct}%`}
            />
            <StatTile label={copy.longestStreak} value={bestStreak} />
          </div>

          {recent.length > 0 && (
            <div className="mt-4">
              <div className="pt-label mb-2">{copy.recentSequence}</div>
              <div className="flex flex-wrap gap-1.5">
                {recent.map((r, idx) => (
                  <span
                    key={idx}
                    className={cn(
                      'pt-mono inline-flex h-6 min-w-6 items-center justify-center border px-1.5 text-[0.75rem] font-bold',
                      r === 'heads'
                        ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                        : 'border-[var(--pt-accent-2)] bg-[var(--pt-accent-2)] text-[var(--pt-accent-2-ink)]',
                    )}
                  >
                    {(r === 'heads' ? headsLabel : tailsLabel).slice(0, 2) ||
                      (r === 'heads' ? 'H' : 'T')}
                  </span>
                ))}
              </div>
            </div>
          )}
        </ToolPanel>
      )}
    </div>
  )
}
