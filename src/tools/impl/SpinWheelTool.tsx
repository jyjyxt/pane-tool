import {
  Disc3,
  Maximize2,
  Minimize2,
  RotateCcw,
  Shuffle,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  CopyButton,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolTextarea,
  ToolToggle,
  cn,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import {
  randomFloat,
  shuffleArray,
  weightedPickIndex,
} from '#/tools/random/randomEngine'
import {
  playWheelTickSound,
  playWinFanfareSound,
} from '#/tools/random/randomSound'
import { isTypingTarget } from '#/tools/time/timeFormat'
import { useFullscreenStage } from '#/tools/time/useFullscreenWakeLock'

interface WheelSlice {
  label: string
  weight: number
  startAngle: number
  endAngle: number
  color: string
}

const SLICE_PALETTE = [
  '#c84b31',
  '#2d5a7b',
  '#d49a3a',
  '#3e7c59',
  '#7e4a7b',
  '#b85d43',
  '#386c8c',
  '#8c6d3f',
  '#4f7a65',
  '#9c475f',
  '#4c5c8a',
  '#b57c3e',
] as const

const COPY: Record<
  LocaleId,
  {
    wheelTitle: string
    entriesTitle: string
    historyTitle: string
    spin: string
    spinning: string
    winnerLabel: string
    removeWinner: string
    removeAutoLabel: string
    entriesLabel: string
    entriesHint: string
    presetLunch: string
    presetLunchItems: string
    presetTeam: string
    presetTeamItems: string
    presetYesNo: string
    presetYesNoItems: string
    shuffleEntries: string
    clearHistory: string
    fullscreen: string
    exitFullscreen: string
    soundOn: string
    soundOff: string
    needTwoEntries: string
    shortcutHint: string
    copyHistory: string
    slicesCount: (n: number) => string
  }
> = {
  en: {
    wheelTitle: 'Spin the Wheel',
    entriesTitle: 'Wheel Entries',
    historyTitle: 'Winner Log',
    spin: 'Spin Wheel',
    spinning: 'Spinning…',
    winnerLabel: 'Winner',
    removeWinner: 'Remove Winner',
    removeAutoLabel: 'Auto-remove winner after spin',
    entriesLabel: 'One entry per line',
    entriesHint: 'Add ":weight" for weighted odds (e.g. Pizza:3)',
    presetLunch: 'Lunch Ideas',
    presetLunchItems: 'Ramen\nSushi\nTacos\nPizza\nPoke Bowl\nBurgers\nCurry\nSalad',
    presetTeam: 'Standup Order',
    presetTeamItems: 'Alex\nMaya\nKenji\nPriya\nLiam\nSofia',
    presetYesNo: 'Decision',
    presetYesNoItems: 'Definitely Yes\nGo For It\nWait & See\nAsk Again\nProbably No\nSkip Today',
    shuffleEntries: 'Shuffle',
    clearHistory: 'Clear Log',
    fullscreen: 'Fullscreen',
    exitFullscreen: 'Exit',
    soundOn: 'Sound On',
    soundOff: 'Muted',
    needTwoEntries: 'Add at least 2 non-empty entries to spin.',
    shortcutHint: 'Space = Spin Wheel · F = Fullscreen',
    copyHistory: 'Copy Log',
    slicesCount: (n) => `${n} slices`,
  },
  'zh-CN': {
    wheelTitle: '幸运大转盘',
    entriesTitle: '转盘名单',
    historyTitle: '中奖历史',
    spin: '开始转动',
    spinning: '转动中…',
    winnerLabel: '抽中结果',
    removeWinner: '移除此项',
    removeAutoLabel: '抽中后自动从转盘移除',
    entriesLabel: '每行一个选项',
    entriesHint: '支持「:权重」加权（如 火锅:3）',
    presetLunch: '今天吃什么',
    presetLunchItems: '火锅\n日料寿司\n烧烤\n麻辣烫\n拉面\n轻食沙拉\n汉堡\n川菜',
    presetTeam: '谁来分享',
    presetTeamItems: '小明\n小红\n阿杰\n琳琳\n大伟\n思琪',
    presetYesNo: '纠结决策',
    presetYesNoItems: '立刻行动\n再想想\n问问朋友\n明天决定\n果断放弃\n试一次',
    shuffleEntries: '打乱',
    clearHistory: '清空记录',
    fullscreen: '全屏',
    exitFullscreen: '退出全屏',
    soundOn: '音效开',
    soundOff: '静音',
    needTwoEntries: '请至少输入 2 个有效选项。',
    shortcutHint: 'Space = 开始转动 · F = 全屏',
    copyHistory: '复制记录',
    slicesCount: (n) => `${n} 个选项`,
  },
  ja: {
    wheelTitle: '抽選ルーレット',
    entriesTitle: 'ルーレット項目',
    historyTitle: '当選履歴',
    spin: 'ルーレットを回す',
    spinning: '回転中…',
    winnerLabel: '当選',
    removeWinner: '当選項目を除外',
    removeAutoLabel: '抽選後に自動で項目を除外',
    entriesLabel: '1行に1項目',
    entriesHint: '「:重み」で確率調整可能（例: ラーメン:3）',
    presetLunch: '今日のランチ',
    presetLunchItems: 'ラーメン\n寿司\nカレー\nパスタ\n定食\nうどん\nハンバーガー\n焼肉',
    presetTeam: '発表順',
    presetTeamItems: '佐藤\n鈴木\n高橋\n田中\n伊藤\n渡辺',
    presetYesNo: '迷ったとき',
    presetYesNoItems: 'すぐ実行\nもう一度検討\n誰かに相談\n明日にする\n見送る\n試してみる',
    shuffleEntries: 'シャッフル',
    clearHistory: 'ログ消去',
    fullscreen: '全画面',
    exitFullscreen: '終了',
    soundOn: '効果音オン',
    soundOff: 'ミュート',
    needTwoEntries: '2つ以上の項目を入力してください。',
    shortcutHint: 'Space = 回転 · F = 全画面',
    copyHistory: '履歴をコピー',
    slicesCount: (n) => `${n} 項目`,
  },
}

function parseLines(raw: string): Array<{ label: string; weight: number }> {
  return raw
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const match = /^(.*?)[:：]\s*(\d+(?:\.\d+)?)$/.exec(line)
      if (match && match[1].trim()) {
        const w = Number.parseFloat(match[2])
        return {
          label: match[1].trim(),
          weight: Number.isFinite(w) && w > 0 ? Math.min(w, 1000) : 1,
        }
      }
      return { label: line, weight: 1 }
    })
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  }
}

function describeSector(
  cx: number,
  cy: number,
  r: number,
  startAngle: number,
  endAngle: number,
): string {
  const span = endAngle - startAngle
  if (span >= 359.99) {
    return `M ${cx} ${cy - r} A ${r} ${r} 0 1 1 ${cx - 0.01} ${cy - r} Z`
  }
  const start = polarToCartesian(cx, cy, r, endAngle)
  const end = polarToCartesian(cx, cy, r, startAngle)
  const largeArc = span > 180 ? 1 : 0
  return `M ${cx} ${cy} L ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 0 ${end.x} ${end.y} Z`
}

export function SpinWheelTool() {
  const copy = useLocalizedCopy(COPY)
  const [rawEntries, setRawEntries] = useState(copy.presetLunchItems)
  const [rotation, setRotation] = useState(0)
  const [spinning, setSpinning] = useState(false)
  const [winner, setWinner] = useState<string | null>(null)
  const [winnerIdx, setWinnerIdx] = useState<number | null>(null)
  const [autoRemove, setAutoRemove] = useState(false)
  const [muted, setMuted] = useState(false)
  const [history, setHistory] = useState<Array<{ id: number; time: string; value: string }>>([])

  const stageRef = useRef<HTMLDivElement>(null)
  const { isFullscreen, toggle: toggleFullscreen } = useFullscreenStage(stageRef)
  const rafRef = useRef<number | null>(null)
  const rotationRef = useRef(0)
  const nextIdRef = useRef(1)
  const mutedRef = useRef(muted)
  const autoRemoveRef = useRef(autoRemove)

  useEffect(() => {
    mutedRef.current = muted
  }, [muted])

  useEffect(() => {
    autoRemoveRef.current = autoRemove
  }, [autoRemove])

  const toggleMuted = useCallback(() => {
    const next = !mutedRef.current
    mutedRef.current = next
    setMuted(next)
  }, [])

  const handleAutoRemoveChange = useCallback((next: boolean) => {
    autoRemoveRef.current = next
    setAutoRemove(next)
  }, [])

  const updateEntries = useCallback((nextRaw: string) => {
    setRawEntries(nextRaw)
    setWinner(null)
    setWinnerIdx(null)
  }, [])

  const parsedEntries = useMemo(() => parseLines(rawEntries), [rawEntries])

  const slices: WheelSlice[] = useMemo(() => {
    const totalWeight = parsedEntries.reduce((acc, e) => acc + e.weight, 0)
    if (totalWeight <= 0) return []
    let cursor = 0
    return parsedEntries.map((entry, idx) => {
      const sweep = (entry.weight / totalWeight) * 360
      const slice: WheelSlice = {
        label: entry.label,
        weight: entry.weight,
        startAngle: cursor,
        endAngle: cursor + sweep,
        color: SLICE_PALETTE[idx % SLICE_PALETTE.length],
      }
      cursor += sweep
      return slice
    })
  }, [parsedEntries])

  const removeEntryByIndex = useCallback((indexToRemove: number) => {
    setRawEntries((prev) => {
      const lines = prev
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)
      if (indexToRemove < 0 || indexToRemove >= lines.length) return prev
      lines.splice(indexToRemove, 1)
      return lines.join('\n')
    })
  }, [])

  const spin = useCallback(() => {
    if (spinning || slices.length < 2) return
    const targetIdx = weightedPickIndex(slices.map((s) => s.weight))
    if (targetIdx < 0) return

    const slice = slices[targetIdx]
    // Pick a random point inside the winning slice (avoiding the exact edge)
    const sliceSpan = slice.endAngle - slice.startAngle
    const innerOffset = slice.startAngle + sliceSpan * (0.15 + randomFloat() * 0.7)
    // Pointer is at top (0 deg). After rotating wheel clockwise by R degrees,
    // the slice angle at the top pointer is (360 - (R % 360)) % 360.
    // So we want (360 - (targetRot % 360)) % 360 === innerOffset.
    const desiredMod = (360 - (innerOffset % 360)) % 360
    const startRot = rotationRef.current
    const currentMod = ((startRot % 360) + 360) % 360
    const deltaMod = (desiredMod - currentMod + 360) % 360
    const extraSpins = (5 + Math.floor(randomFloat() * 3)) * 360
    const endRot = startRot + extraSpins + deltaMod

    const duration = 4200
    const startTime = performance.now()
    setSpinning(true)
    setWinner(null)
    setWinnerIdx(null)

    let lastSliceUnderPointer = -1

    const tick = (now: number) => {
      const elapsed = now - startTime
      const progress = Math.min(1, elapsed / duration)
      // Quintic ease-out for satisfying deceleration
      const eased = 1 - Math.pow(1 - progress, 4)
      const currentRot = startRot + (endRot - startRot) * eased
      rotationRef.current = currentRot
      setRotation(currentRot)

      // Determine slice under top pointer for audio peg click
      const pointerAngle = (360 - (((currentRot % 360) + 360) % 360)) % 360
      const hoveredIdx = slices.findIndex(
        (s) => pointerAngle >= s.startAngle && pointerAngle < s.endAngle,
      )
      if (hoveredIdx !== -1 && hoveredIdx !== lastSliceUnderPointer) {
        lastSliceUnderPointer = hoveredIdx
        playWheelTickSound(mutedRef.current, 1 - progress)
      }

      if (progress < 1) {
        rafRef.current = requestAnimationFrame(tick)
      } else {
        setSpinning(false)
        setWinner(slice.label)
        setWinnerIdx(targetIdx)
        playWinFanfareSound(mutedRef.current)
        setHistory((prev) => [
          {
            id: nextIdRef.current++,
            time: new Date().toTimeString().slice(0, 8),
            value: slice.label,
          },
          ...prev.slice(0, 49),
        ])
        if (autoRemoveRef.current) {
          removeEntryByIndex(targetIdx)
          setWinnerIdx(null)
        }
      }
    }

    if (rafRef.current) cancelAnimationFrame(rafRef.current)
    rafRef.current = requestAnimationFrame(tick)
  }, [removeEntryByIndex, slices, spinning])

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
    }
  }, [])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isTypingTarget(event.target) || event.metaKey || event.ctrlKey || event.altKey) {
        return
      }
      if (event.code === 'Space') {
        event.preventDefault()
        spin()
      } else if (event.key.toLowerCase() === 'f') {
        event.preventDefault()
        toggleFullscreen()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [spin, toggleFullscreen])

  const wheelSvgNode = (
    <div
      className={cn(
        'relative flex w-full flex-col items-center',
        isFullscreen
          ? 'max-w-[min(560px,62dvh)]'
          : 'max-w-[340px] sm:max-w-[400px] lg:w-[clamp(330px,calc(100svh-24rem),490px)] lg:max-w-full',
      )}
    >
      {/* Top pointer triangle */}
      <div
        className="z-10 -mb-3 h-0 w-0"
        style={{
          borderLeft: '12px solid transparent',
          borderRight: '12px solid transparent',
          borderTop: '22px solid var(--pt-accent)',
          filter: 'drop-shadow(0 2px 2px rgba(0,0,0,0.35))',
        }}
      />

      <svg
        viewBox="0 0 320 320"
        className="aspect-square h-auto w-full select-none"
        role="img"
        aria-label={copy.wheelTitle}
      >
        <g transform={`rotate(${rotation} 160 160)`}>
          {slices.length >= 2 ? (
            slices.map((slice, idx) => {
              const midAngle = (slice.startAngle + slice.endAngle) / 2
              const textPos = polarToCartesian(160, 160, 102, midAngle)
              const labelText =
                slice.label.length > 14 ? `${slice.label.slice(0, 13)}…` : slice.label
              return (
                <g key={`${slice.label}-${idx}`}>
                  <path
                    d={describeSector(160, 160, 152, slice.startAngle, slice.endAngle)}
                    fill={slice.color}
                    stroke="var(--pt-surface)"
                    strokeWidth="2"
                  />
                  <text
                    x={textPos.x}
                    y={textPos.y}
                    fill="#faf7f0"
                    fontSize={slices.length > 14 ? 9 : slices.length > 8 ? 11 : 13}
                    fontWeight="700"
                    textAnchor="middle"
                    dominantBaseline="central"
                    transform={`rotate(${midAngle - 90} ${textPos.x} ${textPos.y})`}
                  >
                    {labelText}
                  </text>
                </g>
              )
            })
          ) : (
            <circle
              cx="160"
              cy="160"
              r="152"
              fill="var(--pt-surface-elevated)"
              stroke="var(--pt-border)"
              strokeWidth="2"
            />
          )}
          <circle
            cx="160"
            cy="160"
            r="152"
            fill="none"
            stroke="var(--pt-border)"
            strokeWidth="4"
          />
        </g>

        {/* Center Hub */}
        <circle
          cx="160"
          cy="160"
          r="26"
          fill="var(--pt-surface-elevated)"
          stroke="var(--pt-border)"
          strokeWidth="3"
          className="cursor-pointer"
          onClick={spin}
        />
        <text
          x="160"
          y="160"
          textAnchor="middle"
          dominantBaseline="central"
          fill="var(--pt-ink)"
          fontSize="10"
          fontWeight="800"
          className="pointer-events-none select-none"
        >
          GO
        </text>
      </svg>
    </div>
  )

  const resultAndSpinControls = (
    <>
      {/* Result Banner */}
      <div className="mt-3 flex min-h-[44px] flex-wrap items-center justify-center gap-2 text-center">
        {winner ? (
          <>
            <ToolBadge tone="accent">{copy.winnerLabel}</ToolBadge>
            <span className="pt-display text-2xl font-bold text-[var(--pt-ink)]">
              {winner}
            </span>
            {winnerIdx !== null && !autoRemove && slices.length > 2 && (
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => {
                  removeEntryByIndex(winnerIdx)
                  setWinnerIdx(null)
                }}
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{copy.removeWinner}</span>
              </ToolButton>
            )}
          </>
        ) : slices.length < 2 ? (
          <span className="text-xs text-[var(--pt-danger)]">{copy.needTwoEntries}</span>
        ) : null}
      </div>

      <div className="mt-2">
        <ToolButton
          variant="primary"
          onClick={spin}
          disabled={spinning || slices.length < 2}
          className="min-w-[168px]"
        >
          <Disc3 className={cn('h-4 w-4', spinning && 'animate-spin')} />
          <span>{spinning ? copy.spinning : copy.spin}</span>
        </ToolButton>
      </div>
    </>
  )

  return (
    <div className="space-y-3">
      <div
        ref={stageRef}
        className={cn(
          !isFullscreen && 'lg:flex lg:min-h-[calc(100svh-12.5rem)] lg:flex-col',
          isFullscreen &&
            'fixed inset-0 z-[9999] flex h-dvh w-screen flex-col items-center justify-center overflow-hidden bg-[var(--pt-bg)] px-[max(1rem,env(safe-area-inset-left))] py-[max(1rem,env(safe-area-inset-top))]',
        )}
      >
        {isFullscreen ? (
          <>
            <div className="fixed top-[max(1rem,env(safe-area-inset-top))] right-[max(1rem,env(safe-area-inset-right))] z-20 flex items-center gap-1.5">
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={toggleMuted}
                aria-label={muted ? copy.soundOff : copy.soundOn}
              >
                {muted ? (
                  <VolumeX className="h-3.5 w-3.5" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5" />
                )}
              </ToolButton>
              <ToolButton variant="secondary" size="sm" onClick={toggleFullscreen}>
                <Minimize2 className="h-3.5 w-3.5" />
                <span>{copy.exitFullscreen}</span>
              </ToolButton>
            </div>
            <div className="flex w-full flex-col items-center justify-center">
              {wheelSvgNode}
              {resultAndSpinControls}
            </div>
          </>
        ) : (
          <ToolPanel className="lg:flex lg:flex-1 lg:flex-col">
            {/* Compact Single-Row Control Bar */}
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] pb-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <div className="inline-flex items-center rounded-[var(--pt-radius-pill)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-0.5">
                  {(
                    [
                      [copy.presetLunch, copy.presetLunchItems],
                      [copy.presetTeam, copy.presetTeamItems],
                      [copy.presetYesNo, copy.presetYesNoItems],
                    ] as const
                  ).map(([label, itemsStr]) => {
                    const active = rawEntries.trim() === itemsStr.trim()
                    return (
                      <button
                        key={label}
                        type="button"
                        disabled={spinning}
                        aria-pressed={active}
                        onClick={() => {
                          if (spinning) return
                          updateEntries(itemsStr)
                        }}
                        className={cn(
                          'cursor-pointer rounded-[var(--pt-radius-pill)] px-2.5 py-1 text-xs font-semibold transition-colors disabled:opacity-50',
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

                <ToolBadge tone="neutral">{copy.slicesCount(slices.length)}</ToolBadge>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={toggleMuted}
                  aria-label={muted ? copy.soundOff : copy.soundOn}
                  title={muted ? copy.soundOff : copy.soundOn}
                >
                  {muted ? (
                    <VolumeX className="h-3.5 w-3.5" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5" />
                  )}
                </ToolButton>
                <ToolButton variant="secondary" size="sm" onClick={toggleFullscreen}>
                  <Maximize2 className="h-3.5 w-3.5" />
                  <span>{copy.fullscreen}</span>
                </ToolButton>
              </div>
            </div>

            {/* Asymmetric Hero Wheel + Directly Editable Entries Rail */}
            <div className="grid grid-cols-1 items-center gap-5 py-1 lg:my-auto lg:grid-cols-[minmax(0,1.35fr)_minmax(272px,316px)] lg:gap-7">
              <div className="flex flex-col items-center justify-center">
                {wheelSvgNode}
                {resultAndSpinControls}
              </div>

              <div
                className="flex flex-col gap-3 border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-3.5"
                style={{ borderRadius: 'var(--pt-radius-card)' }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="pt-label text-[var(--pt-ink-muted)]">
                    {copy.entriesTitle}
                  </span>
                  <ToolButton
                    variant="ghost"
                    size="sm"
                    disabled={spinning}
                    onClick={() => {
                      if (spinning) return
                      const lines = rawEntries
                        .split('\n')
                        .map((l) => l.trim())
                        .filter(Boolean)
                      updateEntries(shuffleArray(lines).join('\n'))
                    }}
                  >
                    <Shuffle className="h-3.5 w-3.5" />
                    <span>{copy.shuffleEntries}</span>
                  </ToolButton>
                </div>

                <ToolField label={copy.entriesLabel} hint={copy.entriesHint}>
                  <ToolTextarea
                    rows={8}
                    value={rawEntries}
                    disabled={spinning}
                    onChange={(e) => {
                      if (spinning) return
                      updateEntries(e.target.value)
                    }}
                    className="pt-mono text-xs"
                  />
                </ToolField>

                <ToolToggle
                  checked={autoRemove}
                  onChange={handleAutoRemoveChange}
                  label={copy.removeAutoLabel}
                />
              </div>
            </div>
          </ToolPanel>
        )}
      </div>

      {/* Shortcut Hint (outside the tool panel for a distraction-free first screen) */}
      <p className="px-1 text-center pt-mono text-xs text-[var(--pt-ink-muted)]">
        {copy.shortcutHint}
      </p>

      {/* Winner History (shown once a spin completes; zero empty placeholder clutter) */}
      {history.length > 0 && (
        <ToolPanel
          title={copy.historyTitle}
          actions={
            <div className="flex items-center gap-2">
              <CopyButton
                value={history
                  .map((h, i) => `${history.length - i}. ${h.value} (${h.time})`)
                  .join('\n')}
                label={copy.copyHistory}
              />
              <ToolButton variant="ghost" size="sm" onClick={() => setHistory([])}>
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{copy.clearHistory}</span>
              </ToolButton>
            </div>
          }
        >
          <div className="flex flex-wrap gap-2">
            {history.map((item, idx) => (
              <ToolBadge key={item.id} tone={idx === 0 ? 'accent' : 'neutral'}>
                <span>#{history.length - idx}</span>
                <span>{item.value}</span>
                <span className="opacity-65">{item.time}</span>
              </ToolBadge>
            ))}
          </div>
        </ToolPanel>
      )}
    </div>
  )
}
