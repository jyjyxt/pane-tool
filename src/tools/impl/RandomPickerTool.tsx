import {
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  CopyButton,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolTextarea,
  ToolToggle,
  cn,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { weightedPickIndex } from '#/tools/random/randomEngine'
import {
  playWheelTickSound,
  playWinFanfareSound,
} from '#/tools/random/randomSound'
import { isTypingTarget } from '#/tools/time/timeFormat'

interface WeightedItem {
  id: number
  label: string
  weight: number
}

const QUICK_COUNTS = [1, 2, 3, 5] as const

const COPY: Record<
  LocaleId,
  {
    poolTitle: string
    editPoolBtn: string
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
    readyPrompt: string
    emptyPool: string
    exhaustedPool: string
    clearHistory: string
    copyWinners: string
    soundOn: string
    soundOff: string
    shortcutHint: string
    defaultList: string
  }
> = {
  en: {
    poolTitle: 'Entries & Draw Rules',
    editPoolBtn: 'Edit Pool',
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
    totalDrawn: 'Drawn',
    winnerTitle: 'Selected',
    readyPrompt: 'Press Draw Now or Space to pick from the current pool.',
    emptyPool: 'Add at least one item in Edit Pool to start drawing.',
    exhaustedPool: 'All pool items have been drawn — restore to run again.',
    clearHistory: 'Clear Log',
    copyWinners: 'Copy Winners',
    soundOn: 'Sound On',
    soundOff: 'Muted',
    shortcutHint: 'Space = Draw Now',
    defaultList: 'Alice\nBob\nCharlie\nDiana\nEthan\nFiona\nGeorge\nHannah',
  },
  'zh-CN': {
    poolTitle: '名单与抽签规则',
    editPoolBtn: '编辑名单',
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
    totalDrawn: '已抽',
    winnerTitle: '中签结果',
    readyPrompt: '点击「立即抽取」或按空格键从当前名单中随机抽取。',
    emptyPool: '请点击「编辑名单」添加至少 1 个选项后开始抽取。',
    exhaustedPool: '当前名单已全部抽完，点击「恢复全部名单」即可继续。',
    clearHistory: '清空记录',
    copyWinners: '复制结果',
    soundOn: '音效开',
    soundOff: '静音',
    shortcutHint: 'Space = 立即抽取',
    defaultList: '林晓\n陈默\n苏晴\n周宇\n叶知秋\n许念\n陆川\n顾安',
  },
  ja: {
    poolTitle: 'リストと抽選ルール',
    editPoolBtn: 'リスト編集',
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
    totalDrawn: '累計',
    winnerTitle: '当選結果',
    readyPrompt: '「抽選する」または Space キーで現在のリストから抽選します。',
    emptyPool: '「リスト編集」から1件以上の項目を入力してください。',
    exhaustedPool: 'すべての候補が抽選されました。「全件復元」でやり直せます。',
    clearHistory: '履歴消去',
    copyWinners: '結果をコピー',
    soundOn: '効果音オン',
    soundOff: 'ミュート',
    shortcutHint: 'Space = 抽選する',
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
  const [drawCountDraft, setDrawCountDraft] = useState('1')
  const [allowDuplicates, setAllowDuplicates] = useState(false)
  const [removeAfterDraw, setRemoveAfterDraw] = useState(true)
  const [poolOpen, setPoolOpen] = useState(false)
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

  const applyDrawCount = useCallback((next: number) => {
    const clamped = Math.max(1, Math.min(100, Math.trunc(next)))
    setDrawCount(clamped)
    setDrawCountDraft(String(clamped))
  }, [])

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
        timerRef.current = null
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

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isTypingTarget(event.target) || event.metaKey || event.ctrlKey || event.altKey) {
        return
      }
      if (event.code === 'Space') {
        event.preventDefault()
        runDraw()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [runDraw])

  return (
    <div className="flex flex-1 flex-col gap-3">
      <ToolPanel className="lg:flex lg:min-h-[calc(100svh-13rem)] lg:flex-col">
        {/* Compact Single-Row Studio Bar */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] pb-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <ToolBadge tone={availableItems.length === 0 ? 'danger' : 'accent'}>
              {copy.poolRemaining}: {availableItems.length}/{allItems.length}
            </ToolBadge>

            {totalDrawnCount > 0 && (
              <span className="pt-mono text-xs tabular-nums text-[var(--pt-ink-muted)]">
                {copy.totalDrawn}: <strong className="text-[var(--pt-ink)]">{totalDrawnCount}</strong>
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {eliminatedIds.size > 0 && (
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => setEliminatedIds(new Set())}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{copy.restorePool}</span>
              </ToolButton>
            )}
            {winners.length > 0 && (
              <CopyButton value={winners.join('\n')} label={copy.copyWinners} />
            )}
            <ToolButton
              variant="ghost"
              size="sm"
              onClick={() => setMuted((m) => !m)}
              aria-label={muted ? copy.soundOff : copy.soundOn}
              title={muted ? copy.soundOff : copy.soundOn}
            >
              {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
            </ToolButton>
            <ToolButton
              variant={poolOpen ? 'secondary' : 'ghost'}
              size="sm"
              aria-expanded={poolOpen}
              onClick={() => setPoolOpen((o) => !o)}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>{copy.editPoolBtn}</span>
            </ToolButton>
          </div>
        </div>

        {/* Collapsible Entries & Rules Drawer */}
        {poolOpen && (
          <div className="mb-4 space-y-3 rounded-[var(--pt-radius-card)] border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="pt-label text-[var(--pt-ink-muted)]">{copy.poolTitle}</span>
              <button
                type="button"
                aria-label={copy.editPoolBtn}
                onClick={() => setPoolOpen(false)}
                className="cursor-pointer rounded-full p-1 text-[var(--pt-ink-muted)] transition-colors hover:text-[var(--pt-ink)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
              <ToolField label={copy.entriesLabel} hint={copy.entriesHint}>
                <ToolTextarea
                  rows={6}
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

              <div className="space-y-3">
                <ToolField label={copy.drawCount}>
                  <ToolInput
                    size="sm"
                    type="number"
                    min={1}
                    max={100}
                    step={1}
                    value={drawCountDraft}
                    onChange={(e) => {
                      const raw = e.target.value
                      setDrawCountDraft(raw)
                      const parsed = Math.trunc(Number(raw))
                      if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 100) {
                        setDrawCount(parsed)
                      }
                    }}
                    onBlur={() => {
                      const parsed = Math.trunc(Number(drawCountDraft))
                      applyDrawCount(Number.isFinite(parsed) && parsed >= 1 ? parsed : 1)
                    }}
                  />
                </ToolField>

                <div className="space-y-2 pt-1">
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
            </div>
          </div>
        )}

        {/* Centered Live Draw Stage */}
        <div className="flex w-full flex-col items-center py-2 lg:my-auto">
          <div
            className={cn(
              'flex w-full max-w-2xl flex-col items-center justify-center rounded-[var(--pt-radius-card)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-5 py-7 text-center',
              'min-h-[clamp(190px,calc(100svh-30rem),270px)]',
            )}
          >
            {rolling && previewLabel ? (
              <div className="pt-display animate-pulse text-4xl font-extrabold text-[var(--pt-accent)] sm:text-5xl">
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
                      className="border-2 border-[var(--pt-accent)] bg-[var(--pt-surface-elevated)] px-4 py-2 pt-display text-2xl font-bold text-[var(--pt-ink)] sm:text-3xl"
                    >
                      {w}
                    </div>
                  ))}
                </div>
              </div>
            ) : availableItems.length > 0 ? (
              <div className="flex flex-col items-center gap-3.5">
                <div className="flex max-w-lg flex-wrap items-center justify-center gap-1.5">
                  {availableItems.slice(0, 10).map((item) => (
                    <span
                      key={item.id}
                      className="rounded-[var(--pt-radius-pill)] border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-2.5 py-1 text-xs font-medium text-[var(--pt-ink)]"
                    >
                      {item.label}
                      {item.weight !== 1 && (
                        <span className="ml-1 pt-mono text-[11px] text-[var(--pt-ink-muted)]">
                          ×{item.weight}
                        </span>
                      )}
                    </span>
                  ))}
                  {availableItems.length > 10 && (
                    <ToolBadge tone="neutral">+{availableItems.length - 10}</ToolBadge>
                  )}
                </div>
                <p className="max-w-sm text-xs text-[var(--pt-ink-muted)]">
                  {copy.readyPrompt}
                </p>
              </div>
            ) : (
              <p className="max-w-sm text-sm text-[var(--pt-ink-muted)]">
                {allItems.length > 0 ? copy.exhaustedPool : copy.emptyPool}
              </p>
            )}
          </div>

          {/* Primary Draw Action + Quick Winner Count Pills */}
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            {availableItems.length === 0 && allItems.length > 0 ? (
              <ToolButton
                variant="primary"
                onClick={() => setEliminatedIds(new Set())}
                className="min-w-[164px]"
              >
                <RotateCcw className="h-4 w-4" />
                <span>{copy.restorePool}</span>
              </ToolButton>
            ) : (
              <ToolButton
                variant="primary"
                onClick={runDraw}
                disabled={rolling || availableItems.length === 0}
                className="min-w-[164px]"
              >
                <Sparkles className="h-4 w-4" />
                <span>{rolling ? copy.drawing : copy.drawBtn}</span>
              </ToolButton>
            )}
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
            {QUICK_COUNTS.map((n) => {
              const active = drawCount === n
              return (
                <button
                  key={n}
                  type="button"
                  aria-pressed={active}
                  onClick={() => applyDrawCount(n)}
                  className={cn(
                    'pt-mono cursor-pointer rounded-[var(--pt-radius-pill)] border px-2.5 py-1 text-xs font-semibold transition-all active:scale-95',
                    active
                      ? 'border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] text-[var(--pt-accent)]'
                      : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-border-strong)] hover:text-[var(--pt-ink)]',
                  )}
                >
                  ×{n}
                </button>
              )
            })}
          </div>
        </div>
      </ToolPanel>

      {/* Shortcut Hint (outside primary ToolPanel) */}
      <p className="px-1 text-center pt-mono text-xs text-[var(--pt-ink-muted)]">
        {copy.shortcutHint}
      </p>

      {/* Previous Rounds Log (hidden on first load until a round is drawn) */}
      {rounds.length > 0 && (
        <ToolPanel
          title={copy.historyTitle}
          actions={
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
          }
        >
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
                <span className="pt-mono text-xs tabular-nums text-[var(--pt-ink-muted)]">
                  {round.time}
                </span>
              </div>
            ))}
          </div>
        </ToolPanel>
      )}
    </div>
  )
}
