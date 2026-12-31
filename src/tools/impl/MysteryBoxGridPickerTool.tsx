import {
  Download,
  Eye,
  EyeOff,
  Gift,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Trash2,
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
  ToolPanel,
  ToolTextarea,
  cn,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { exportTextFile, randomInt } from '#/tools/random/randomEngine'
import { isTypingTarget } from '#/tools/time/timeFormat'

type BoxTheme = 'blindbox' | 'egg' | 'chest' | 'envelope'
type PrizeTier = 'grand' | 'rare' | 'standard' | 'empty'

interface MysteryCell {
  index: number
  label: string
  tier: PrizeTier
  opened: boolean
  openedAt?: string
}

interface RevealLog {
  step: number
  boxNo: number
  label: string
  tier: PrizeTier
  time: string
}

const GRID_SIZE_OPTIONS = [6, 9, 12, 16, 20, 25] as const

const COPY: Record<
  LocaleId,
  {
    titleSetup: string
    editPoolBtn: string
    titleLog: string
    themeBlindbox: string
    themeEgg: string
    themeChest: string
    themeEnvelope: string
    gridSizeLabel: string
    reshuffleBtn: string
    revealAllBtn: string
    peekOn: string
    peekOff: string
    soundOn: string
    soundOff: string
    prizesLabel: string
    prizesHint: string
    presetsLabel: string
    presetParty: string
    presetClass: string
    presetEnvelope: string
    statOpened: string
    statGrandLeft: string
    emptySlotText: string
    tierGrand: string
    tierRare: string
    tierStandard: string
    tierEmpty: string
    tapToOpen: string
    readyPrompt: string
    latestReveal: string
    exportCsv: string
    copyMd: string
    clearLog: string
    colStep: string
    colBox: string
    colResult: string
    colTier: string
    colTime: string
    shortcutHint: string
    sampleParty: string
    sampleClass: string
    sampleEnvelope: string
  }
> = {
  en: {
    titleSetup: 'Prize Pool & Grid Size',
    editPoolBtn: 'Edit Prizes',
    titleLog: 'Reveal Audit Log',
    themeBlindbox: 'Blind Box',
    themeEgg: 'Egg',
    themeChest: 'Chest',
    themeEnvelope: 'Envelope',
    gridSizeLabel: 'Total Boxes',
    reshuffleBtn: 'Shuffle New Board',
    revealAllBtn: 'Reveal All',
    peekOn: 'Peek: ON',
    peekOff: 'Host Peek',
    soundOn: 'Sound On',
    soundOff: 'Muted',
    prizesLabel: 'Prize entries (optional count: Prize * 3; prefix ! for Grand Prize)',
    prizesHint: 'Remaining boxes are auto-filled with "Better Luck Next Time" slots',
    presetsLabel: 'Presets',
    presetParty: 'Event Party',
    presetClass: 'Classroom',
    presetEnvelope: 'Red Envelopes',
    statOpened: 'Opened',
    statGrandLeft: 'Grand Left',
    emptySlotText: 'Better Luck Next Time',
    tierGrand: 'Grand',
    tierRare: 'Bonus',
    tierStandard: 'Prize',
    tierEmpty: 'Empty',
    tapToOpen: 'Open',
    readyPrompt: 'Click any numbered box on the board to reveal its prize.',
    latestReveal: 'Just revealed',
    exportCsv: 'Export CSV',
    copyMd: 'Copy Markdown',
    clearLog: 'Clear Log',
    colStep: '#',
    colBox: 'Box',
    colResult: 'Outcome',
    colTier: 'Tier',
    colTime: 'Time',
    shortcutHint: 'Click any box to open · R = Shuffle New Board',
    sampleParty:
      '!Grand Prize: Wireless Headphones * 1\n!Mystery Tech Box * 1\nCoffee Gift Card * 3\nDesk Figurine * 4\nSticker Pack * 4',
    sampleClass:
      '!Homework Pass * 2\nPick Front Seat * 3\n+5 Bonus Points * 4\nTeam Leader Pick * 3',
    sampleEnvelope:
      '!$100 Lucky Envelope * 1\n!$50 Lucky Envelope * 2\n$20 Envelope * 4\n$10 Envelope * 5\n$5 Envelope * 4',
  },
  'zh-CN': {
    titleSetup: '自定义奖池与格子总数',
    editPoolBtn: '编辑奖池',
    titleLog: '开盒流水与审计榜单',
    themeBlindbox: '盲盒',
    themeEgg: '金蛋',
    themeChest: '宝箱',
    themeEnvelope: '红包',
    gridSizeLabel: '格子总数',
    reshuffleBtn: '加密洗牌重开',
    revealAllBtn: '全部揭晓',
    peekOn: '透视：开',
    peekOff: '主持人透视',
    soundOn: '音效开',
    soundOff: '静音',
    prizesLabel: '每行一项（数量写法：奖品 * 3；行首加 ! 标记为特等奖）',
    prizesHint: '未填满的格子将自动补齐为「谢谢参与」空盒',
    presetsLabel: '场景预设',
    presetParty: '年会砸金蛋',
    presetClass: '课堂奖励盒',
    presetEnvelope: '拼手气红包墙',
    statOpened: '已开',
    statGrandLeft: '剩大奖',
    emptySlotText: '谢谢参与',
    tierGrand: '特等奖',
    tierRare: '惊喜奖',
    tierStandard: '常规奖',
    tierEmpty: '空盒',
    tapToOpen: '点击开启',
    readyPrompt: '点击任意编号盲盒或金蛋即可揭晓内容。',
    latestReveal: '最新揭晓',
    exportCsv: '导出 CSV',
    copyMd: '复制 Markdown',
    clearLog: '清空记录',
    colStep: '序号',
    colBox: '编号',
    colResult: '开出内容',
    colTier: '等级',
    colTime: '时间',
    shortcutHint: '点击任意格子开盒 · R = 重新洗牌开局',
    sampleParty:
      '!特等奖：降噪耳机 * 1\n!隐藏款机械键盘 * 1\n精品咖啡券 * 3\n桌搭潮玩盲盒 * 4\n定制贴纸礼包 * 4',
    sampleClass:
      '!免作业金牌 * 2\n自选同桌卡 * 3\n平时分 +5 分 * 4\n小零食大礼包 * 3',
    sampleEnvelope:
      '!888 元手气王 * 1\n!200 元大红包 * 2\n66 元顺顺红包 * 4\n20 元开心红包 * 5\n8.8 元彩头红包 * 4',
  },
  ja: {
    titleSetup: '景品プール・ボックス数設定',
    editPoolBtn: '景品編集',
    titleLog: '抽選結果履歴',
    themeBlindbox: 'ボックス',
    themeEgg: '金の卵',
    themeChest: '宝箱',
    themeEnvelope: 'お年玉',
    gridSizeLabel: 'ボックス総数',
    reshuffleBtn: 'シャッフル再生成',
    revealAllBtn: 'すべて開封',
    peekOn: 'プレビュー: ON',
    peekOff: '司会者プレビュー',
    soundOn: '効果音オン',
    soundOff: 'ミュート',
    prizesLabel: '1行に1景品（個数指定：景品名 * 3、先頭に ! で特賞）',
    prizesHint: '余った枠は自動でハズレ枠として暗号シャッフル配置されます',
    presetsLabel: 'プリセット',
    presetParty: 'イベント抽選',
    presetClass: '授業ご褒美',
    presetEnvelope: 'お年玉ボード',
    statOpened: '開封',
    statGrandLeft: '残特賞',
    emptySlotText: 'ハズレ（また挑戦）',
    tierGrand: '特賞',
    tierRare: 'レア',
    tierStandard: '当たり',
    tierEmpty: 'ハズレ',
    tapToOpen: '開封',
    readyPrompt: '番号付きボックスをクリックして景品を開封します。',
    latestReveal: '直近の開封',
    exportCsv: 'CSV 書き出し',
    copyMd: 'Markdown コピー',
    clearLog: 'ログ消去',
    colStep: '順',
    colBox: '番号',
    colResult: '結果',
    colTier: 'ランク',
    colTime: '時刻',
    shortcutHint: 'ボックスをクリックで開封 · R = シャッフル再生成',
    sampleParty:
      '!特賞：ノイキャンヘッドホン * 1\n!シークレット賞 * 1\nカフェギフト券 * 3\n限定フィギュア * 4\nステッカーセット * 4',
    sampleClass:
      '!宿題フリーパス * 2\n席選び権 * 3\nボーナス +5点 * 4\nお菓子パック * 3',
    sampleEnvelope:
      '!10,000円 当たり * 1\n!5,000円 当たり * 2\n1,000円 * 4\n500円 * 5\n100円 * 4',
  },
}

function buildShuffledBoard(
  rawText: string,
  gridSize: number,
  emptyLabel: string,
): MysteryCell[] {
  const pool: Array<{ label: string; tier: PrizeTier }> = []
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)

  for (const line of lines) {
    const isGrand = line.startsWith('!') || line.startsWith('！')
    const cleaned = isGrand ? line.slice(1).trim() : line
    if (!cleaned) continue
    const match = cleaned.match(/^(.*?)(?:\s*[*×]\s*|\s+[xX]\s*)(\d+)$/)
    const hasCount = Boolean(match && match[1].trim().length > 0)
    const label = hasCount ? match![1].trim() : cleaned
    const count = Math.min(gridSize, Math.max(1, hasCount ? Number(match![2]) : 1))
    const tier: PrizeTier = isGrand ? 'grand' : count <= 2 ? 'rare' : 'standard'
    for (let i = 0; i < count; i++) {
      if (pool.length < gridSize) pool.push({ label, tier })
    }
  }

  while (pool.length < gridSize) {
    pool.push({ label: emptyLabel, tier: 'empty' })
  }

  // Unbiased CSPRNG Fisher-Yates shuffle
  for (let i = pool.length - 1; i > 0; i--) {
    const j = randomInt(0, i)
    ;[pool[i], pool[j]] = [pool[j], pool[i]]
  }

  return pool.map((item, idx) => ({
    index: idx + 1,
    label: item.label,
    tier: item.tier,
    opened: false,
  }))
}

function playRevealSound(
  ctxRef: React.MutableRefObject<AudioContext | null>,
  tier: PrizeTier,
) {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return
    if (!ctxRef.current) ctxRef.current = new AudioCtx()
    const ctx = ctxRef.current
    if (ctx.state === 'suspended') void ctx.resume()

    const notes =
      tier === 'grand'
        ? [523.25, 659.25, 783.99, 1046.5]
        : tier === 'empty'
          ? [240, 190]
          : [440, 587.33]

    notes.forEach((freq, i) => {
      const start = ctx.currentTime + i * 0.085
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = tier === 'grand' ? 'triangle' : 'sine'
      osc.frequency.setValueAtTime(freq, start)
      gain.gain.setValueAtTime(0.0001, start)
      gain.gain.exponentialRampToValueAtTime(0.09, start + 0.015)
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.22)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(start)
      osc.stop(start + 0.24)
    })
  } catch {
    // ignore
  }
}

export function MysteryBoxGridPickerTool() {
  const t = useLocalizedCopy(COPY)
  const [theme, setTheme] = useState<BoxTheme>('blindbox')
  const [gridSize, setGridSize] = useState(16)
  const [rawInput, setRawInput] = useState(t.sampleParty)
  const [hostPeek, setHostPeek] = useState(false)
  const [soundEnabled, setSoundEnabled] = useState(true)
  const [setupOpen, setSetupOpen] = useState(false)
  const [cells, setCells] = useState<MysteryCell[]>(() =>
    buildShuffledBoard(t.sampleParty, 16, t.emptySlotText),
  )
  const [logs, setLogs] = useState<RevealLog[]>([])
  const audioRef = useRef<AudioContext | null>(null)

  const rebuild = useCallback(
    (nextText: string, nextSize: number) => {
      setCells(buildShuffledBoard(nextText, nextSize, t.emptySlotText))
      setLogs([])
    },
    [t.emptySlotText],
  )

  useEffect(() => {
    return () => {
      void audioRef.current?.close()
      audioRef.current = null
    }
  }, [])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isTypingTarget(event.target) || event.metaKey || event.ctrlKey || event.altKey) {
        return
      }
      if (event.key.toLowerCase() === 'r') {
        event.preventDefault()
        rebuild(rawInput, gridSize)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [gridSize, rawInput, rebuild])

  const openBox = (index: number) => {
    const target = cells.find((c) => c.index === index)
    if (!target || target.opened) return
    const time = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
    setCells((prev) =>
      prev.map((c) => (c.index === index ? { ...c, opened: true, openedAt: time } : c)),
    )
    setLogs((prev) => [
      {
        step: prev.length + 1,
        boxNo: index,
        label: target.label,
        tier: target.tier,
        time,
      },
      ...prev,
    ])
    if (soundEnabled) playRevealSound(audioRef, target.tier)
  }

  const revealAll = () => {
    const time = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
    setCells((prev) => prev.map((c) => (c.opened ? c : { ...c, opened: true, openedAt: time })))
  }

  const openedCount = useMemo(() => cells.filter((c) => c.opened).length, [cells])
  const grandLeft = useMemo(
    () => cells.filter((c) => !c.opened && c.tier === 'grand').length,
    [cells],
  )
  const lastLog = logs[0] ?? null

  const tierLabel = useCallback(
    (tier: PrizeTier) =>
      tier === 'grand'
        ? t.tierGrand
        : tier === 'rare'
          ? t.tierRare
          : tier === 'standard'
            ? t.tierStandard
            : t.tierEmpty,
    [t.tierEmpty, t.tierGrand, t.tierRare, t.tierStandard],
  )

  const tierTone = (tier: PrizeTier) =>
    tier === 'grand'
      ? 'accent'
      : tier === 'rare'
        ? 'accent2'
        : tier === 'standard'
          ? 'success'
          : 'neutral'

  const themeGlyph =
    theme === 'egg' ? '🥚' : theme === 'chest' ? '🧰' : theme === 'envelope' ? '🧧' : '🎁'

  const gridColsClass =
    gridSize <= 9
      ? 'grid-cols-3'
      : gridSize <= 12
        ? 'grid-cols-3 sm:grid-cols-4'
        : gridSize <= 16
          ? 'grid-cols-4'
          : 'grid-cols-4 sm:grid-cols-5'

  const tileHeightClass =
    gridSize <= 9
      ? 'min-h-[88px] sm:min-h-[100px]'
      : gridSize <= 16
        ? 'min-h-[74px] sm:min-h-[82px]'
        : 'min-h-[66px] sm:min-h-[72px]'

  const markdownLog = useMemo(() => {
    if (logs.length === 0) return ''
    const head = `| ${t.colStep} | ${t.colBox} | ${t.colResult} | ${t.colTier} | ${t.colTime} |\n| --- | --- | --- | --- | --- |`
    const rows = logs.map(
      (l) => `| ${l.step} | #${l.boxNo} | ${l.label} | ${tierLabel(l.tier)} | ${l.time} |`,
    )
    return [head, ...rows].join('\n')
  }, [logs, t.colBox, t.colResult, t.colStep, t.colTier, t.colTime, tierLabel])

  const exportCsv = () => {
    if (logs.length === 0) return
    const lines = [
      'Step,BoxNo,Result,Tier,Time',
      ...logs.map((l) => `${l.step},${l.boxNo},"${l.label.replaceAll('"', '""')}",${l.tier},${l.time}`),
    ]
    exportTextFile('mystery-box-results.csv', lines.join('\n'), 'text/csv;charset=utf-8')
  }

  return (
    <div className="flex flex-1 flex-col gap-3">
      <ToolPanel className="lg:flex lg:min-h-[calc(100svh-12.5rem)] lg:flex-col">
        {/* Compact Single-Row Studio Bar */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] pb-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center rounded-[var(--pt-radius-pill)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-0.5">
              {(
                [
                  ['blindbox', '🎁', t.themeBlindbox],
                  ['egg', '🥚', t.themeEgg],
                  ['chest', '🧰', t.themeChest],
                  ['envelope', '🧧', t.themeEnvelope],
                ] as const
              ).map(([key, glyph, label]) => {
                const active = theme === key
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setTheme(key)}
                    title={label}
                    className={cn(
                      'inline-flex cursor-pointer items-center gap-1 rounded-[var(--pt-radius-pill)] px-2.5 py-1 text-xs font-semibold transition-colors',
                      active
                        ? 'bg-[var(--pt-ink)] text-[var(--pt-surface-elevated)]'
                        : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                    )}
                  >
                    <span aria-hidden="true">{glyph}</span>
                    <span className="hidden md:inline">{label}</span>
                  </button>
                )
              })}
            </div>

            <span className="pt-mono text-xs tabular-nums text-[var(--pt-ink-muted)]">
              {t.statOpened}: <strong className="text-[var(--pt-ink)]">{openedCount}/{cells.length}</strong>
              {' · '}
              {t.statGrandLeft}: <strong className="text-[var(--pt-accent)]">{grandLeft}</strong>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <ToolButton
              variant={hostPeek ? 'secondary' : 'ghost'}
              size="sm"
              aria-pressed={hostPeek}
              onClick={() => setHostPeek((p) => !p)}
            >
              {hostPeek ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{hostPeek ? t.peekOn : t.peekOff}</span>
            </ToolButton>
            <ToolButton
              variant="ghost"
              size="sm"
              onClick={() => setSoundEnabled((s) => !s)}
              aria-label={soundEnabled ? t.soundOn : t.soundOff}
              title={soundEnabled ? t.soundOn : t.soundOff}
            >
              {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            </ToolButton>
            <ToolButton
              variant={setupOpen ? 'secondary' : 'ghost'}
              size="sm"
              aria-expanded={setupOpen}
              onClick={() => setSetupOpen((o) => !o)}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>{t.editPoolBtn}</span>
            </ToolButton>
          </div>
        </div>

        {/* Collapsible Prize Pool & Grid Size Drawer */}
        {setupOpen && (
          <div className="mb-4 space-y-3 rounded-[var(--pt-radius-card)] border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="pt-label text-[var(--pt-ink-muted)]">{t.titleSetup}</span>
              <button
                type="button"
                aria-label={t.editPoolBtn}
                onClick={() => setSetupOpen(false)}
                className="cursor-pointer rounded-full p-1 text-[var(--pt-ink-muted)] transition-colors hover:text-[var(--pt-ink)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <ToolField label={t.gridSizeLabel}>
                <div className="flex flex-wrap gap-1.5">
                  {GRID_SIZE_OPTIONS.map((n) => {
                    const active = gridSize === n
                    return (
                      <button
                        key={n}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          setGridSize(n)
                          rebuild(rawInput, n)
                        }}
                        className={cn(
                          'pt-mono cursor-pointer rounded-[var(--pt-radius-pill)] border px-2.5 py-1 text-xs font-semibold transition-colors',
                          active
                            ? 'border-[var(--pt-ink)] bg-[var(--pt-ink)] text-[var(--pt-surface-elevated)]'
                            : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] text-[var(--pt-ink-soft)] hover:text-[var(--pt-ink)]',
                        )}
                      >
                        {n}
                      </button>
                    )
                  })}
                </div>
              </ToolField>

              <ToolField label={t.presetsLabel}>
                <div className="flex flex-wrap gap-1.5">
                  <ToolButton
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setRawInput(t.sampleParty)
                      setTheme('egg')
                      rebuild(t.sampleParty, gridSize)
                    }}
                  >
                    {t.presetParty}
                  </ToolButton>
                  <ToolButton
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setRawInput(t.sampleClass)
                      setTheme('blindbox')
                      rebuild(t.sampleClass, gridSize)
                    }}
                  >
                    {t.presetClass}
                  </ToolButton>
                  <ToolButton
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setRawInput(t.sampleEnvelope)
                      setTheme('envelope')
                      rebuild(t.sampleEnvelope, gridSize)
                    }}
                  >
                    {t.presetEnvelope}
                  </ToolButton>
                </div>
              </ToolField>
            </div>

            <ToolField label={t.prizesLabel} hint={t.prizesHint}>
              <ToolTextarea
                rows={5}
                value={rawInput}
                onChange={(e) => setRawInput(e.target.value)}
                className="pt-mono text-xs"
              />
            </ToolField>

            <div className="flex justify-end">
              <ToolButton
                variant="secondary"
                size="sm"
                onClick={() => {
                  rebuild(rawInput, gridSize)
                  setSetupOpen(false)
                }}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{t.reshuffleBtn}</span>
              </ToolButton>
            </div>
          </div>
        )}

        {/* Centered Interactive Mystery Grid Stage */}
        <div className="flex w-full flex-col items-center py-1 lg:my-auto">
          {/* Reserved Latest Reveal Strip (zero CLS) */}
          <div className="mb-3 flex min-h-[38px] w-full max-w-3xl items-center justify-center">
            {lastLog ? (
              <div className="flex w-full flex-wrap items-center justify-between gap-2 rounded-[var(--pt-radius-input)] border border-[var(--pt-accent)] bg-[var(--pt-surface-alt)] px-3.5 py-1.5">
                <div className="flex items-center gap-2 text-xs">
                  <Gift className="h-4 w-4 shrink-0 text-[var(--pt-accent)]" />
                  <span className="text-[var(--pt-ink-muted)]">
                    {t.latestReveal} #{lastLog.boxNo}:
                  </span>
                  <span className="text-sm font-bold text-[var(--pt-ink)]">{lastLog.label}</span>
                </div>
                <ToolBadge tone={tierTone(lastLog.tier)}>{tierLabel(lastLog.tier)}</ToolBadge>
              </div>
            ) : (
              <p className="text-center text-xs text-[var(--pt-ink-muted)]">{t.readyPrompt}</p>
            )}
          </div>

          {/* Mystery Grid */}
          <div className={cn('grid w-full max-w-3xl gap-2', gridColsClass)}>
            {cells.map((cell) => {
              const isRevealed = cell.opened
              return (
                <button
                  key={cell.index}
                  type="button"
                  onClick={() => openBox(cell.index)}
                  className={cn(
                    'relative flex cursor-pointer flex-col items-center justify-center rounded-xl border p-2 text-center transition-all duration-150',
                    tileHeightClass,
                    isRevealed
                      ? cell.tier === 'grand'
                        ? 'border-[var(--pt-accent)] bg-[var(--pt-surface-alt)] shadow-sm'
                        : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] opacity-90'
                      : 'border-[var(--pt-border-strong)] bg-[var(--pt-surface-elevated)] hover:-translate-y-0.5 hover:border-[var(--pt-accent)]',
                  )}
                >
                  <span className="pt-mono absolute top-1 left-2 text-[0.75rem] font-bold text-[var(--pt-ink-muted)]">
                    #{cell.index}
                  </span>

                  {isRevealed ? (
                    <div className="mt-2 flex flex-col items-center gap-0.5">
                      <ToolBadge tone={tierTone(cell.tier)}>{tierLabel(cell.tier)}</ToolBadge>
                      <span className="line-clamp-2 text-xs font-bold text-[var(--pt-ink)]">
                        {cell.label}
                      </span>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-0.5">
                      <span className="text-xl leading-none sm:text-2xl" aria-hidden="true">
                        {themeGlyph}
                      </span>
                      <span className="line-clamp-1 text-[0.75rem] text-[var(--pt-ink-muted)]">
                        {hostPeek ? cell.label : t.tapToOpen}
                      </span>
                    </div>
                  )}
                </button>
              )
            })}
          </div>

          {/* Primary Board Actions */}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
            <ToolButton variant="primary" onClick={() => rebuild(rawInput, gridSize)}>
              <RotateCcw className="h-4 w-4" />
              <span>{t.reshuffleBtn}</span>
            </ToolButton>
            <ToolButton variant="secondary" onClick={revealAll}>
              <Sparkles className="h-4 w-4" />
              <span>{t.revealAllBtn}</span>
            </ToolButton>
          </div>
        </div>
      </ToolPanel>

      {/* Shortcut Hint (outside primary ToolPanel) */}
      <p className="px-1 text-center pt-mono text-xs text-[var(--pt-ink-muted)]">
        {t.shortcutHint}
      </p>

      {/* Reveal Audit Log (hidden on first load until a box is opened) */}
      {logs.length > 0 && (
        <ToolPanel
          title={t.titleLog}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <CopyButton value={markdownLog} label={t.copyMd} />
              <ToolButton variant="ghost" size="sm" onClick={exportCsv}>
                <Download className="h-3.5 w-3.5" />
                <span>{t.exportCsv}</span>
              </ToolButton>
              <ToolButton variant="ghost" size="sm" onClick={() => setLogs([])}>
                <Trash2 className="h-3.5 w-3.5" />
                <span>{t.clearLog}</span>
              </ToolButton>
            </div>
          }
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--pt-border)] text-[var(--pt-ink-muted)]">
                  <th className="py-2 pr-3 font-semibold">{t.colStep}</th>
                  <th className="py-2 pr-3 font-semibold">{t.colBox}</th>
                  <th className="py-2 pr-3 font-semibold">{t.colResult}</th>
                  <th className="py-2 pr-3 font-semibold">{t.colTier}</th>
                  <th className="py-2 font-semibold">{t.colTime}</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((row) => (
                  <tr
                    key={`${row.step}-${row.boxNo}`}
                    className="border-b border-[var(--pt-border-subtle)]"
                  >
                    <td className="py-1.5 pr-3 pt-mono tabular-nums text-[var(--pt-ink-muted)]">
                      {row.step}
                    </td>
                    <td className="py-1.5 pr-3 pt-mono font-bold tabular-nums text-[var(--pt-ink)]">
                      #{row.boxNo}
                    </td>
                    <td className="py-1.5 pr-3 font-semibold text-[var(--pt-ink)]">{row.label}</td>
                    <td className="py-1.5 pr-3">
                      <ToolBadge tone={tierTone(row.tier)}>{tierLabel(row.tier)}</ToolBadge>
                    </td>
                    <td className="py-1.5 pt-mono tabular-nums text-[var(--pt-ink-muted)]">
                      {row.time}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ToolPanel>
      )}
    </div>
  )
}
