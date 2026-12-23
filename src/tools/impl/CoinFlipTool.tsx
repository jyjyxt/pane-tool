import { Coins, RotateCcw, Sparkles, Volume2, VolumeX } from 'lucide-react'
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

type CoinSide = 'heads' | 'tails'

const COPY: Record<
  LocaleId,
  {
    stageEyebrow: string
    stageTitle: string
    configEyebrow: string
    configTitle: string
    statsEyebrow: string
    statsTitle: string
    flipOnce: string
    flipping: string
    batchLabel: string
    flipN: (n: number) => string
    headsDefault: string
    tailsDefault: string
    headsLabelInput: string
    tailsLabelInput: string
    presets: string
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
    prompt: string
    shortcutHint: string
    copyStats: string
  }
> = {
  en: {
    stageEyebrow: 'Fair 50 / 50 Toss',
    stageTitle: 'Coin Flip',
    configEyebrow: 'Customize & Batch Toss',
    configTitle: 'Coin Settings',
    statsEyebrow: 'Distribution & Streak',
    statsTitle: 'Session Statistics',
    flipOnce: 'Flip Coin',
    flipping: 'Flipping…',
    batchLabel: 'Batch Flip Simulation',
    flipN: (n) => `Flip ×${n}`,
    headsDefault: 'HEADS',
    tailsDefault: 'TAILS',
    headsLabelInput: 'Side A Label',
    tailsLabelInput: 'Side B Label',
    presets: 'Quick Label Presets',
    presetClassic: 'Heads / Tails',
    presetYesNo: 'Yes / No',
    presetDoSkip: 'Do It / Skip',
    totalFlips: 'Total Flips',
    headsCount: 'Side A',
    tailsCount: 'Side B',
    longestStreak: 'Best Streak',
    recentSequence: 'Recent Tosses',
    resetStats: 'Reset Stats',
    soundOn: 'Sound On',
    soundOff: 'Muted',
    prompt: 'Click the coin or press Space to toss.',
    shortcutHint: 'Shortcut: Space = Flip Coin',
    copyStats: 'Copy Summary',
  },
  'zh-CN': {
    stageEyebrow: '公平 50 / 50 抛掷',
    stageTitle: '抛硬币',
    configEyebrow: '自定义两面与批量模拟',
    configTitle: '硬币配置',
    statsEyebrow: '概率分布与连胜',
    statsTitle: '统计面板',
    flipOnce: '抛硬币',
    flipping: '翻转中…',
    batchLabel: '批量抛掷模拟',
    flipN: (n) => `连抛 ${n} 次`,
    headsDefault: '正面',
    tailsDefault: '反面',
    headsLabelInput: 'A 面文字',
    tailsLabelInput: 'B 面文字',
    presets: '快捷标签',
    presetClassic: '正面 / 反面',
    presetYesNo: '是 / 否',
    presetDoSkip: '去 / 不去',
    totalFlips: '总次数',
    headsCount: 'A 面次数',
    tailsCount: 'B 面次数',
    longestStreak: '最长连续',
    recentSequence: '最近抛掷序列',
    resetStats: '清空统计',
    soundOn: '音效开',
    soundOff: '静音',
    prompt: '点击硬币或按空格键立即抛掷。',
    shortcutHint: '快捷键：空格键 = 抛一次',
    copyStats: '复制统计',
  },
  ja: {
    stageEyebrow: '公正な 50 / 50 トス',
    stageTitle: 'コイントス',
    configEyebrow: 'ラベル設定・一括トス',
    configTitle: 'コイン設定',
    statsEyebrow: '出現率と連続記録',
    statsTitle: 'セッション統計',
    flipOnce: 'コインを投げる',
    flipping: '回転中…',
    batchLabel: '一括シミュレーション',
    flipN: (n) => `${n}回トス`,
    headsDefault: '表',
    tailsDefault: '裏',
    headsLabelInput: '表ラベル',
    tailsLabelInput: '裏ラベル',
    presets: 'クイックプリセット',
    presetClassic: '表 / 裏',
    presetYesNo: 'YES / NO',
    presetDoSkip: 'やる / やめる',
    totalFlips: '合計回数',
    headsCount: '表の回数',
    tailsCount: '裏の回数',
    longestStreak: '最大連続',
    recentSequence: '直近の結果',
    resetStats: '統計リセット',
    soundOn: '効果音オン',
    soundOff: 'ミュート',
    prompt: 'コインをクリックするか Space キーでトスします。',
    shortcutHint: 'ショートカット: Space = コイントス',
    copyStats: '統計をコピー',
  },
}

export function CoinFlipTool() {
  const copy = useLocalizedCopy(COPY)
  const [headsLabel, setHeadsLabel] = useState(copy.headsDefault)
  const [tailsLabel, setTailsLabel] = useState(copy.tailsDefault)
  const [side, setSide] = useState<CoinSide>('heads')
  const [hasFlipped, setHasFlipped] = useState(false)
  const [flipping, setFlipping] = useState(false)
  const [spinDeg, setSpinDeg] = useState(0)
  const [muted, setMuted] = useState(false)
  const [headsTotal, setHeadsTotal] = useState(0)
  const [tailsTotal, setTailsTotal] = useState(0)
  const [bestStreak, setBestStreak] = useState(0)
  const [currentStreak, setCurrentStreak] = useState<{ side: CoinSide | null; count: number }>({
    side: null,
    count: 0,
  })
  const [recent, setRecent] = useState<CoinSide[]>([])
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
      setSide(result)
      setHasFlipped(true)
      setFlipping(false)
      if (result === 'heads') setHeadsTotal((n) => n + 1)
      else setTailsTotal((n) => n + 1)
      setRecent((prev) => [result, ...prev.slice(0, 59)])
      setCurrentStreak((prev) => {
        const nextCount = prev.side === result ? prev.count + 1 : 1
        setBestStreak((best) => Math.max(best, nextCount))
        return { side: result, count: nextCount }
      })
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
      let runSide = currentStreak.side
      let runLen = currentStreak.count
      let maxRun = bestStreak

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

      setSide(last)
      setHasFlipped(true)
      setHeadsTotal((n) => n + addHeads)
      setTailsTotal((n) => n + addTails)
      setBestStreak(maxRun)
      setCurrentStreak({ side: runSide, count: runLen })
      setRecent((prev) => [...batchRecent, ...prev].slice(0, 60))
    },
    [bestStreak, currentStreak, muted, side],
  )

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current)
    }
  }, [])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isTypingTarget(event.target)) return
      if (event.code === 'Space') {
        event.preventDefault()
        flipOnce()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [flipOnce])

  const total = headsTotal + tailsTotal
  const headsPct = total > 0 ? ((headsTotal / total) * 100).toFixed(1) : '50.0'
  const tailsPct = total > 0 ? ((tailsTotal / total) * 100).toFixed(1) : '50.0'

  const summaryText = useMemo(
    () =>
      `Total: ${total} | ${headsLabel}: ${headsTotal} (${headsPct}%) | ${tailsLabel}: ${tailsTotal} (${tailsPct}%) | Best Streak: ${bestStreak}`,
    [bestStreak, headsLabel, headsPct, headsTotal, tailsLabel, tailsPct, tailsTotal, total],
  )

  const activeText = side === 'heads' ? headsLabel || copy.headsDefault : tailsLabel || copy.tailsDefault

  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <ToolPanel
          eyebrow={copy.stageEyebrow}
          title={copy.stageTitle}
          actions={
            <ToolButton variant="ghost" size="sm" onClick={() => setMuted((m) => !m)}>
              {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
              <span>{muted ? copy.soundOff : copy.soundOn}</span>
            </ToolButton>
          }
        >
          <div className="flex min-h-[280px] flex-col items-center justify-center border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-6">
            <button
              type="button"
              onClick={flipOnce}
              className="group relative flex h-40 w-40 cursor-pointer items-center justify-center rounded-full border-4 transition-transform duration-300 focus:outline-none"
              style={{
                borderColor:
                  side === 'heads' ? 'var(--pt-accent)' : 'var(--pt-accent-2)',
                background:
                  side === 'heads'
                    ? 'var(--pt-surface-elevated)'
                    : 'var(--pt-surface)',
                transform: `perspective(600px) rotateY(${flipping ? spinDeg : 0}deg) scale(${flipping ? 1.08 : 1})`,
              }}
              aria-label={copy.flipOnce}
            >
              <div
                className="flex h-32 w-32 flex-col items-center justify-center rounded-full border-2 border-dashed px-3 text-center"
                style={{
                  borderColor:
                    side === 'heads' ? 'var(--pt-accent)' : 'var(--pt-accent-2)',
                }}
              >
                <Coins
                  className="mb-1 h-5 w-5 opacity-70"
                  style={{
                    color:
                      side === 'heads' ? 'var(--pt-accent)' : 'var(--pt-accent-2)',
                  }}
                />
                <span className="pt-display break-words text-xl font-bold tracking-wide text-[var(--pt-ink)]">
                  {activeText}
                </span>
              </div>
            </button>

            <div className="mt-5 text-center">
              {hasFlipped ? (
                <ToolBadge tone={side === 'heads' ? 'accent' : 'accent2'}>
                  {activeText}
                </ToolBadge>
              ) : (
                <p className="text-xs text-[var(--pt-ink-muted)]">{copy.prompt}</p>
              )}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">
              {copy.shortcutHint}
            </span>
            <ToolButton
              variant="primary"
              onClick={flipOnce}
              disabled={flipping}
              className="min-w-[140px]"
            >
              <Sparkles className="h-4 w-4" />
              <span>{flipping ? copy.flipping : copy.flipOnce}</span>
            </ToolButton>
          </div>
        </ToolPanel>

        <ToolPanel eyebrow={copy.configEyebrow} title={copy.configTitle}>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <ToolField label={copy.headsLabelInput}>
                <ToolInput
                  value={headsLabel}
                  onChange={(e) => setHeadsLabel(e.target.value)}
                  maxLength={24}
                />
              </ToolField>
              <ToolField label={copy.tailsLabelInput}>
                <ToolInput
                  value={tailsLabel}
                  onChange={(e) => setTailsLabel(e.target.value)}
                  maxLength={24}
                />
              </ToolField>
            </div>

            <ToolField label={copy.presets}>
              <div className="flex flex-wrap gap-1.5">
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setHeadsLabel(copy.headsDefault)
                    setTailsLabel(copy.tailsDefault)
                  }}
                >
                  {copy.presetClassic}
                </ToolButton>
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setHeadsLabel('YES')
                    setTailsLabel('NO')
                  }}
                >
                  {copy.presetYesNo}
                </ToolButton>
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    const parts = copy.presetDoSkip.split(' / ')
                    setHeadsLabel(parts[0] ?? 'Do It')
                    setTailsLabel(parts[1] ?? 'Skip')
                  }}
                >
                  {copy.presetDoSkip}
                </ToolButton>
              </div>
            </ToolField>

            <ToolField label={copy.batchLabel}>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[10, 50, 100, 1000].map((n) => (
                  <ToolButton
                    key={n}
                    variant="secondary"
                    size="sm"
                    disabled={flipping}
                    onClick={() => flipBatch(n)}
                  >
                    {copy.flipN(n)}
                  </ToolButton>
                ))}
              </div>
            </ToolField>
          </div>
        </ToolPanel>
      </div>

      <ToolPanel
        eyebrow={copy.statsEyebrow}
        title={copy.statsTitle}
        actions={
          total > 0 && (
            <div className="flex items-center gap-2">
              <CopyButton value={summaryText} label={copy.copyStats} />
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => {
                  if (timerRef.current) {
                    window.clearTimeout(timerRef.current)
                    timerRef.current = null
                  }
                  setFlipping(false)
                  setHeadsTotal(0)
                  setTailsTotal(0)
                  setBestStreak(0)
                  setCurrentStreak({ side: null, count: 0 })
                  setRecent([])
                  setHasFlipped(false)
                }}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{copy.resetStats}</span>
              </ToolButton>
            </div>
          )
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

        {/* Ratio bar */}
        <div className="mt-4">
          <div className="flex h-3 w-full overflow-hidden border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]">
            <div
              className="h-full transition-all duration-300"
              style={{
                width: `${total > 0 ? (headsTotal / total) * 100 : 50}%`,
                backgroundColor: 'var(--pt-accent)',
              }}
            />
            <div
              className="h-full transition-all duration-300"
              style={{
                width: `${total > 0 ? (tailsTotal / total) * 100 : 50}%`,
                backgroundColor: 'var(--pt-accent-2)',
              }}
            />
          </div>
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
                  {(r === 'heads' ? headsLabel : tailsLabel).slice(0, 2) || (r === 'heads' ? 'H' : 'T')}
                </span>
              ))}
            </div>
          </div>
        )}
      </ToolPanel>
    </div>
  )
}
