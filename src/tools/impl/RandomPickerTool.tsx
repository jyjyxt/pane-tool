import { RotateCcw, Sparkles, Trophy, Volume2, VolumeX } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolTextarea,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { weightedPickIndex } from '#/tools/random/randomEngine'
import {
  playWheelTickSound,
  playWinFanfareSound,
} from '#/tools/random/randomSound'

interface WeightedItem {
  id: number
  label: string
  weight: number
}

const COPY: Record<
  LocaleId,
  {
    inputEyebrow: string
    inputTitle: string
    stageEyebrow: string
    stageTitle: string
    historyEyebrow: string
    historyTitle: string
    entriesLabel: string
    entriesHint: string
    drawCount: string
    allowDuplicates: string
    removeAfterDraw: string
    drawBtn: string
    drawing: string
    restorePool: string
    poolRemaining: string
    totalDrawn: string
    winnerTitle: string
    emptyPool: string
    emptyHistory: string
    clearHistory: string
    copyWinners: string
    soundOn: string
    soundOff: string
    defaultList: string
  }
> = {
  en: {
    inputEyebrow: 'Raffle Pool',
    inputTitle: 'Entries & Rules',
    stageEyebrow: 'Live Draw Stage',
    stageTitle: 'Random Picker',
    historyEyebrow: 'Draw Log',
    historyTitle: 'Previous Rounds',
    entriesLabel: 'Names or items (one per line)',
    entriesHint: 'Optional ":weight" suffix for weighted tickets (e.g. Alice:3)',
    drawCount: 'Winners per draw',
    allowDuplicates: 'Allow duplicates within one draw',
    removeAfterDraw: 'Eliminate winners from pool (no replacement)',
    drawBtn: 'Draw Now',
    drawing: 'Drawing…',
    restorePool: 'Restore All',
    poolRemaining: 'In Pool',
    totalDrawn: 'Drawn So Far',
    winnerTitle: 'Selected',
    emptyPool: 'Add at least one item to start drawing.',
    emptyHistory: 'No rounds drawn yet.',
    clearHistory: 'Clear Log',
    copyWinners: 'Copy Winners',
    soundOn: 'Sound On',
    soundOff: 'Muted',
    defaultList: 'Alice\nBob\nCharlie\nDiana\nEthan\nFiona\nGeorge\nHannah',
  },
  'zh-CN': {
    inputEyebrow: '抽签池配置',
    inputTitle: '名单与规则',
    stageEyebrow: '实时开奖台',
    stageTitle: '名单抽奖与抽签',
    historyEyebrow: '开奖记录',
    historyTitle: '历史轮次',
    entriesLabel: '名单或选项（每行一项）',
    entriesHint: '支持用「:权重」增加中签概率（如 张三:3）',
    drawCount: '单次抽取人数',
    allowDuplicates: '允许单次抽中重复项（放回）',
    removeAfterDraw: '抽中后移出名单（不放回）',
    drawBtn: '立即抽取',
    drawing: '滚动抽签中…',
    restorePool: '恢复全部名单',
    poolRemaining: '池内剩余',
    totalDrawn: '累计已抽',
    winnerTitle: '中签结果',
    emptyPool: '请输入至少 1 个名单项即可开始抽取。',
    emptyHistory: '暂无抽签记录。',
    clearHistory: '清空记录',
    copyWinners: '复制结果',
    soundOn: '音效开',
    soundOff: '静音',
    defaultList: '林晓\n陈默\n苏晴\n周宇\n叶知秋\n许念\n陆川\n顾安',
  },
  ja: {
    inputEyebrow: '抽選プール',
    inputTitle: 'リストとルール',
    stageEyebrow: '抽選ステージ',
    stageTitle: 'ランダム抽選・くじ引き',
    historyEyebrow: '抽選履歴',
    historyTitle: '過去のラウンド',
    entriesLabel: '名前または項目（1行に1件）',
    entriesHint: '「:重み」で当選倍率を指定可能（例: 田中:3）',
    drawCount: '1回の抽出数',
    allowDuplicates: '重複当選を許可',
    removeAfterDraw: '当選者をリストから除外（復元なし）',
    drawBtn: '抽選する',
    drawing: '抽選中…',
    restorePool: '全件復元',
    poolRemaining: '残り候補',
    totalDrawn: '累計当選',
    winnerTitle: '当選結果',
    emptyPool: '1件以上の項目を入力してください。',
    emptyHistory: 'まだ抽選履歴がありません。',
    clearHistory: '履歴消去',
    copyWinners: '結果をコピー',
    soundOn: '効果音オン',
    soundOff: 'ミュート',
    defaultList: '佐藤\n鈴木\n高橋\n田中\n伊藤\n渡辺\n山本\n中村',
  },
}

function parseWeighted(text: string): WeightedItem[] {
  return text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((line, id) => {
      const m = /^(.*?)[:：]\s*(\d+(?:\.\d+)?)$/.exec(line)
      if (m && m[1].trim()) {
        const w = Number.parseFloat(m[2])
        return { id, label: m[1].trim(), weight: Number.isFinite(w) && w > 0 ? w : 1 }
      }
      return { id, label: line, weight: 1 }
    })
}

export function RandomPickerTool() {
  const copy = useLocalizedCopy(COPY)
  const [rawText, setRawText] = useState(copy.defaultList)
  const [eliminatedIds, setEliminatedIds] = useState<Set<number>>(() => new Set())
  const [drawCount, setDrawCount] = useState(1)
  const [allowDuplicates, setAllowDuplicates] = useState(false)
  const [removeAfterDraw, setRemoveAfterDraw] = useState(true)
  const [muted, setMuted] = useState(false)
  const [rolling, setRolling] = useState(false)
  const [previewLabel, setPreviewLabel] = useState<string | null>(null)
  const [winners, setWinners] = useState<string[]>([])
  const [rounds, setRounds] = useState<Array<{ id: number; time: string; items: string[] }>>([])
  const [totalDrawnCount, setTotalDrawnCount] = useState(0)

  const timerRef = useRef<number | null>(null)
  const roundIdRef = useRef(1)

  const allItems = useMemo(() => parseWeighted(rawText), [rawText])
  const availableItems = useMemo(
    () => allItems.filter((item) => !eliminatedIds.has(item.id)),
    [allItems, eliminatedIds],
  )

  const runDraw = useCallback(() => {
    if (rolling || availableItems.length === 0) return
    const targetCount = allowDuplicates
      ? Math.max(1, drawCount)
      : Math.min(Math.max(1, drawCount), availableItems.length)

    // Precompute true CSPRNG winners
    let pool = [...availableItems]
    const picked: WeightedItem[] = []
    for (let i = 0; i < targetCount; i++) {
      if (pool.length === 0) break
      const idx = weightedPickIndex(pool.map((p) => p.weight))
      if (idx < 0) break
      const chosen = pool[idx]
      picked.push(chosen)
      if (!allowDuplicates) {
        pool = pool.filter((item) => item.label !== chosen.label)
      }
    }
    const pickedLabels = picked.map((p) => p.label)
    const pickedIds = picked.map((p) => p.id)

    setRolling(true)
    setWinners([])
    let step = 0
    const totalSteps = 14

    const animate = () => {
      step++
      const flashIdx = step % availableItems.length
      setPreviewLabel(availableItems[flashIdx].label)
      try {
        playWheelTickSound(muted, 1 - step / totalSteps)
      } catch {
        // Ignore Web Audio errors when AudioContext is unavailable
      }

      if (step < totalSteps) {
        timerRef.current = window.setTimeout(animate, 45 + step * 12)
      } else {
        setRolling(false)
        setPreviewLabel(null)
        setWinners(pickedLabels)
        try {
          playWinFanfareSound(muted)
        } catch {
          // Ignore Web Audio errors when AudioContext is unavailable
        }
        setRounds((prev) => [
          {
            id: roundIdRef.current++,
            time: new Date().toTimeString().slice(0, 8),
            items: pickedLabels,
          },
          ...prev.slice(0, 39),
        ])
        setTotalDrawnCount((prev) => prev + pickedLabels.length)
        if (removeAfterDraw) {
          setEliminatedIds((prev) => {
            const next = new Set(prev)
            for (const id of pickedIds) next.add(id)
            return next
          })
        }
      }
    }

    if (timerRef.current) window.clearTimeout(timerRef.current)
    animate()
  }, [allowDuplicates, availableItems, drawCount, muted, removeAfterDraw, rolling])

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current)
    }
  }, [])

  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <ToolPanel
          eyebrow={copy.inputEyebrow}
          title={copy.inputTitle}
          actions={
            eliminatedIds.size > 0 && (
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => setEliminatedIds(new Set())}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{copy.restorePool}</span>
              </ToolButton>
            )
          }
        >
          <div className="space-y-4">
            <ToolField label={copy.entriesLabel} hint={copy.entriesHint}>
              <ToolTextarea
                rows={8}
                value={rawText}
                onChange={(e) => {
                  if (timerRef.current) {
                    window.clearTimeout(timerRef.current)
                    timerRef.current = null
                  }
                  setRolling(false)
                  setPreviewLabel(null)
                  setRawText(e.target.value)
                  setEliminatedIds(new Set())
                }}
                className="pt-mono text-xs"
              />
            </ToolField>

            <ToolField label={copy.drawCount}>
              <ToolInput
                type="number"
                min={1}
                max={100}
                value={drawCount}
                onChange={(e) =>
                  setDrawCount(Math.max(1, Math.min(100, Number(e.target.value) || 1)))
                }
              />
            </ToolField>

            <div className="space-y-2">
              <ToolToggle
                checked={removeAfterDraw}
                onChange={(next) => {
                  setRemoveAfterDraw(next)
                  if (next) setAllowDuplicates(false)
                }}
                label={copy.removeAfterDraw}
              />
              <ToolToggle
                checked={allowDuplicates}
                onChange={(next) => {
                  setAllowDuplicates(next)
                  if (next) setRemoveAfterDraw(false)
                }}
                label={copy.allowDuplicates}
              />
            </div>
          </div>
        </ToolPanel>

        <ToolPanel
          eyebrow={copy.stageEyebrow}
          title={copy.stageTitle}
          actions={
            <div className="flex items-center gap-2">
              {winners.length > 0 && (
                <CopyButton value={winners.join('\n')} label={copy.copyWinners} />
              )}
              <ToolButton variant="ghost" size="sm" onClick={() => setMuted((m) => !m)}>
                {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                <span>{muted ? copy.soundOff : copy.soundOn}</span>
              </ToolButton>
            </div>
          }
        >
          <div className="mb-4 grid grid-cols-2 gap-3">
            <StatTile
              label={copy.poolRemaining}
              value={`${availableItems.length} / ${allItems.length}`}
            />
            <StatTile label={copy.totalDrawn} value={totalDrawnCount} />
          </div>

          <div className="flex min-h-[210px] flex-col items-center justify-center border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-5 text-center">
            {rolling && previewLabel ? (
              <div className="pt-display animate-pulse text-3xl font-bold text-[var(--pt-accent)] sm:text-4xl">
                {previewLabel}
              </div>
            ) : winners.length > 0 ? (
              <div className="space-y-3">
                <div className="flex items-center justify-center gap-1.5">
                  <Trophy className="h-4 w-4 text-[var(--pt-accent)]" />
                  <span className="pt-label">{copy.winnerTitle}</span>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  {winners.map((w, idx) => (
                    <div
                      key={`${w}-${idx}`}
                      className="border-2 border-[var(--pt-accent)] bg-[var(--pt-surface-elevated)] px-4 py-2 pt-display text-2xl font-bold text-[var(--pt-ink)]"
                    >
                      {w}
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <p className="text-xs text-[var(--pt-ink-muted)]">{copy.emptyPool}</p>
            )}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
            {availableItems.length === 0 && allItems.length > 0 && (
              <ToolButton
                variant="secondary"
                onClick={() => setEliminatedIds(new Set())}
              >
                <RotateCcw className="h-4 w-4" />
                <span>{copy.restorePool}</span>
              </ToolButton>
            )}
            <ToolButton
              variant="primary"
              onClick={runDraw}
              disabled={rolling || availableItems.length === 0}
              className="min-w-[150px]"
            >
              <Sparkles className="h-4 w-4" />
              <span>{rolling ? copy.drawing : copy.drawBtn}</span>
            </ToolButton>
          </div>
        </ToolPanel>
      </div>

      <ToolPanel
        eyebrow={copy.historyEyebrow}
        title={copy.historyTitle}
        actions={
          rounds.length > 0 && (
            <ToolButton
              variant="ghost"
              size="sm"
              onClick={() => {
                setRounds([])
                setTotalDrawnCount(0)
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{copy.clearHistory}</span>
            </ToolButton>
          )
        }
      >
        {rounds.length === 0 ? (
          <p className="py-3 text-center text-xs text-[var(--pt-ink-muted)]">
            {copy.emptyHistory}
          </p>
        ) : (
          <div className="divide-y divide-[var(--pt-border-subtle)] border border-[var(--pt-border-subtle)]">
            {rounds.map((round, idx) => (
              <div
                key={round.id}
                className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <ToolBadge>#{rounds.length - idx}</ToolBadge>
                  <span className="font-semibold text-[var(--pt-ink)]">
                    {round.items.join(', ')}
                  </span>
                </div>
                <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                  {round.time}
                </span>
              </div>
            ))}
          </div>
        )}
      </ToolPanel>
    </div>
  )
}
