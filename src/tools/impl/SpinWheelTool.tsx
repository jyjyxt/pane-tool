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
    wheelEyebrow: string
    wheelTitle: string
    entriesEyebrow: string
    entriesTitle: string
    historyEyebrow: string
    historyTitle: string
    spin: string
    spinning: string
    winnerLabel: string
    removeWinner: string
    removeAutoLabel: string
    entriesLabel: string
    entriesHint: string
    presets: string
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
    emptyHistory: string
    copyHistory: string
  }
> = {
  en: {
    wheelEyebrow: 'Interactive Decision Wheel',
    wheelTitle: 'Spin the Wheel',
    entriesEyebrow: 'Slices & Weights',
    entriesTitle: 'Wheel Entries',
    historyEyebrow: 'Spin Results',
    historyTitle: 'Winner Log',
    spin: 'Spin Wheel',
    spinning: 'Spinning…',
    winnerLabel: 'Winner',
    removeWinner: 'Remove Winner',
    removeAutoLabel: 'Auto-remove winner after spin',
    entriesLabel: 'One entry per line',
    entriesHint: 'Add ":weight" for weighted odds (e.g. Pizza:3)',
    presets: 'Quick Presets',
    presetLunch: 'Lunch Ideas',
    presetLunchItems: 'Ramen\nSushi\nTacos\nPizza\nPoke Bowl\nBurgers\nCurry\nSalad',
    presetTeam: 'Standup Order',
    presetTeamItems: 'Alex\nMaya\nKenji\nPriya\nLiam\nSofia',
    presetYesNo: 'Decision',
    presetYesNoItems: 'Definitely Yes\nGo For It\nWait & See\nAsk Again\nProbably No\nSkip Today',
    shuffleEntries: 'Shuffle Slices',
    clearHistory: 'Clear Log',
    fullscreen: 'Fullscreen',
    exitFullscreen: 'Exit Fullscreen',
    soundOn: 'Sound On',
    soundOff: 'Muted',
    needTwoEntries: 'Add at least 2 non-empty entries to spin.',
    shortcutHint: 'Shortcut: Space = Spin Wheel',
    emptyHistory: 'No spins yet.',
    copyHistory: 'Copy Log',
  },
  'zh-CN': {
    wheelEyebrow: '互动决策大转盘',
    wheelTitle: '幸运大转盘',
    entriesEyebrow: '选项与权重',
    entriesTitle: '转盘名单',
    historyEyebrow: '转动记录',
    historyTitle: '中奖历史',
    spin: '开始转动',
    spinning: '转动中…',
    winnerLabel: '抽中结果',
    removeWinner: '移除此项',
    removeAutoLabel: '抽中后自动从转盘移除',
    entriesLabel: '每行一个选项',
    entriesHint: '支持用「:权重」加权（如 火锅:3）',
    presets: '快捷预设',
    presetLunch: '今天吃什么',
    presetLunchItems: '火锅\n日料寿司\n烧烤\n麻辣烫\n拉面\n轻食沙拉\n汉堡\n川菜',
    presetTeam: '谁来分享',
    presetTeamItems: '小明\n小红\n阿杰\n琳琳\n大伟\n思琪',
    presetYesNo: '纠结决策',
    presetYesNoItems: '立刻行动\n再想想\n问问朋友\n明天决定\n果断放弃\n试一次',
    shuffleEntries: '打乱顺序',
    clearHistory: '清空记录',
    fullscreen: '全屏演示',
    exitFullscreen: '退出全屏',
    soundOn: '音效开',
    soundOff: '静音',
    needTwoEntries: '请至少输入 2 个有效选项。',
    shortcutHint: '快捷键：空格键 = 转动转盘',
    emptyHistory: '暂无转动记录。',
    copyHistory: '复制记录',
  },
  ja: {
    wheelEyebrow: 'インタラクティブルーレット',
    wheelTitle: '抽選ルーレット',
    entriesEyebrow: '項目と重み付け',
    entriesTitle: 'ルーレット項目',
    historyEyebrow: '抽選ログ',
    historyTitle: '当選履歴',
    spin: 'ルーレットを回す',
    spinning: '回転中…',
    winnerLabel: '当選',
    removeWinner: '当選項目を除外',
    removeAutoLabel: '抽選後に自動で項目を除外',
    entriesLabel: '1行に1項目',
    entriesHint: '「:重み」で確率調整可能（例: ラーメン:3）',
    presets: 'プリセット',
    presetLunch: '今日のランチ',
    presetLunchItems: 'ラーメン\n寿司\nカレー\nパスタ\n定食\nうどん\nハンバーガー\n焼肉',
    presetTeam: '発表順',
    presetTeamItems: '佐藤\n鈴木\n高橋\n田中\n伊藤\n渡辺',
    presetYesNo: '迷ったとき',
    presetYesNoItems: 'すぐ実行\nもう一度検討\n誰かに相談\n明日にする\n見送る\n試してみる',
    shuffleEntries: '項目をシャッフル',
    clearHistory: 'ログ消去',
    fullscreen: '全画面',
    exitFullscreen: '全画面終了',
    soundOn: '効果音オン',
    soundOff: 'ミュート',
    needTwoEntries: '2つ以上の項目を入力してください。',
    shortcutHint: 'ショートカット: Space = 回転',
    emptyHistory: 'まだ結果がありません。',
    copyHistory: '履歴をコピー',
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
  const { isFullscreen, isPseudoFullscreen, toggle: toggleFullscreen } =
    useFullscreenStage(stageRef)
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
      if (isTypingTarget(event.target)) return
      if (event.code === 'Space') {
        event.preventDefault()
        spin()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [spin])

  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        {/* Wheel Stage */}
        <ToolPanel
          eyebrow={copy.wheelEyebrow}
          title={copy.wheelTitle}
          actions={
            <div className="flex items-center gap-2">
              <ToolButton variant="ghost" size="sm" onClick={toggleFullscreen}>
                {isFullscreen ? (
                  <Minimize2 className="h-3.5 w-3.5" />
                ) : (
                  <Maximize2 className="h-3.5 w-3.5" />
                )}
                <span>{isFullscreen ? copy.exitFullscreen : copy.fullscreen}</span>
              </ToolButton>
              <ToolButton variant="ghost" size="sm" onClick={toggleMuted}>
                {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                <span>{muted ? copy.soundOff : copy.soundOn}</span>
              </ToolButton>
            </div>
          }
        >
          <div
            ref={stageRef}
            className={cn(
              'flex flex-col items-center justify-center border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-5',
              isFullscreen && 'h-screen w-screen bg-[var(--pt-surface)] p-8',
              isPseudoFullscreen ? 'fixed inset-0 z-50' : isFullscreen && 'relative',
            )}
          >
            {isFullscreen && (
              <div className="absolute top-4 right-4 z-20">
                <ToolButton variant="secondary" size="sm" onClick={toggleFullscreen}>
                  <Minimize2 className="h-3.5 w-3.5" />
                  <span>{copy.exitFullscreen}</span>
                </ToolButton>
              </div>
            )}
            {/* Pointer + SVG Wheel */}
            <div className="relative flex w-full max-w-[360px] flex-col items-center">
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
                className="h-auto w-full max-w-[340px] select-none"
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

            {/* Result Banner */}
            <div className="mt-4 flex min-h-[52px] flex-wrap items-center justify-center gap-2 text-center">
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
              ) : (
                <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                  {copy.shortcutHint}
                </span>
              )}
            </div>

            <div className="mt-3">
              <ToolButton
                variant="primary"
                onClick={spin}
                disabled={spinning || slices.length < 2}
                className="min-w-[160px]"
              >
                <Disc3 className={cn('h-4 w-4', spinning && 'animate-spin')} />
                <span>{spinning ? copy.spinning : copy.spin}</span>
              </ToolButton>
            </div>
          </div>
        </ToolPanel>

        {/* Entries Panel */}
        <ToolPanel
          eyebrow={copy.entriesEyebrow}
          title={copy.entriesTitle}
          actions={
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
          }
        >
          <div className="space-y-4">
            <ToolField label={copy.entriesLabel} hint={copy.entriesHint}>
              <ToolTextarea
                rows={9}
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

            <ToolField label={copy.presets}>
              <div className="flex flex-wrap gap-1.5">
                <ToolButton
                  variant="ghost"
                  size="sm"
                  disabled={spinning}
                  onClick={() => {
                    if (spinning) return
                    updateEntries(copy.presetLunchItems)
                  }}
                >
                  {copy.presetLunch}
                </ToolButton>
                <ToolButton
                  variant="ghost"
                  size="sm"
                  disabled={spinning}
                  onClick={() => {
                    if (spinning) return
                    updateEntries(copy.presetTeamItems)
                  }}
                >
                  {copy.presetTeam}
                </ToolButton>
                <ToolButton
                  variant="ghost"
                  size="sm"
                  disabled={spinning}
                  onClick={() => {
                    if (spinning) return
                    updateEntries(copy.presetYesNoItems)
                  }}
                >
                  {copy.presetYesNo}
                </ToolButton>
              </div>
            </ToolField>
          </div>
        </ToolPanel>
      </div>

      {/* Winner History */}
      <ToolPanel
        eyebrow={copy.historyEyebrow}
        title={copy.historyTitle}
        actions={
          history.length > 0 && (
            <div className="flex items-center gap-2">
              <CopyButton
                value={history.map((h, i) => `${history.length - i}. ${h.value} (${h.time})`).join('\n')}
                label={copy.copyHistory}
              />
              <ToolButton variant="ghost" size="sm" onClick={() => setHistory([])}>
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{copy.clearHistory}</span>
              </ToolButton>
            </div>
          )
        }
      >
        {history.length === 0 ? (
          <p className="py-3 text-center text-xs text-[var(--pt-ink-muted)]">
            {copy.emptyHistory}
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {history.map((item, idx) => (
              <ToolBadge key={item.id} tone={idx === 0 ? 'accent' : 'neutral'}>
                <span>#{history.length - idx}</span>
                <span>{item.value}</span>
                <span className="opacity-65">{item.time}</span>
              </ToolBadge>
            ))}
          </div>
        )}
      </ToolPanel>
    </div>
  )
}
