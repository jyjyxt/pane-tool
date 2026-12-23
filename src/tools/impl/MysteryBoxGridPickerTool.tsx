import {
  Download,
  Eye,
  EyeOff,
  Gift,
  RotateCcw,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { useCallback, useMemo, useRef, useState } from 'react'
import {
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolSelect,
  ToolTextarea,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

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

const COPY: Record<
  LocaleId,
  {
    eyebrowBoard: string
    titleBoard: string
    eyebrowSetup: string
    titleSetup: string
    eyebrowLog: string
    titleLog: string
    themeLabel: string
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
    statRemaining: string
    statGrandLeft: string
    statLast: string
    emptySlotText: string
    tierGrand: string
    tierRare: string
    tierStandard: string
    tierEmpty: string
    tapToOpen: string
    latestReveal: string
    exportCsv: string
    copyMd: string
    clearLog: string
    noLog: string
    colStep: string
    colBox: string
    colResult: string
    colTier: string
    colTime: string
    sampleParty: string
    sampleClass: string
    sampleEnvelope: string
  }
> = {
  en: {
    eyebrowBoard: 'Interactive Mystery Grid',
    titleBoard: 'Blind Box & Golden Egg Board',
    eyebrowSetup: 'Prize Pool & Grid',
    titleSetup: 'Configure Boxes & Quantities',
    eyebrowLog: 'Unboxed History',
    titleLog: 'Reveal Audit Log',
    themeLabel: 'Box Style',
    themeBlindbox: 'Blind Box',
    themeEgg: 'Golden Egg',
    themeChest: 'Treasure Chest',
    themeEnvelope: 'Lucky Envelope',
    gridSizeLabel: 'Total Boxes',
    reshuffleBtn: 'Shuffle New Board',
    revealAllBtn: 'Reveal All',
    peekOn: 'Host Peek: ON',
    peekOff: 'Host Peek',
    soundOn: 'Sound On',
    soundOff: 'Muted',
    prizesLabel: 'Prize entries (optional count: Prize * 3; prefix ! for Grand Prize)',
    prizesHint: 'Remaining boxes are auto-filled with "Thank You / Try Again" slots',
    presetsLabel: 'Presets',
    presetParty: 'Event Party',
    presetClass: 'Classroom',
    presetEnvelope: 'Red Envelopes',
    statOpened: 'Boxes Opened',
    statRemaining: 'Unopened',
    statGrandLeft: 'Grand Left',
    statLast: 'Last Unboxed',
    emptySlotText: 'Better Luck Next Time',
    tierGrand: 'Grand',
    tierRare: 'Bonus',
    tierStandard: 'Prize',
    tierEmpty: 'Empty',
    tapToOpen: 'Click to open',
    latestReveal: 'Just revealed',
    exportCsv: 'Export CSV',
    copyMd: 'Copy Markdown',
    clearLog: 'Clear Log',
    noLog: 'Click any numbered box on the board to crack it open and log the result.',
    colStep: '#',
    colBox: 'Box',
    colResult: 'Outcome',
    colTier: 'Tier',
    colTime: 'Time',
    sampleParty:
      '!Grand Prize: Wireless Headphones * 1\n!Mystery Tech Box * 1\nCoffee Gift Card * 3\nDesk Figurine * 4\nSticker Pack * 4',
    sampleClass:
      '!Homework Pass * 2\nPick Front Seat * 3\n+5 Bonus Points * 4\nTeam Leader Pick * 3',
    sampleEnvelope:
      '!$100 Lucky Envelope * 1\n!$50 Lucky Envelope * 2\n$20 Envelope * 4\n$10 Envelope * 5\n$5 Envelope * 4',
  },
  'zh-CN': {
    eyebrowBoard: '互动盲盒抽奖板',
    titleBoard: '砸金蛋 / 盲盒 / 红包网格抽奖',
    eyebrowSetup: '奖池与格数',
    titleSetup: '自定义奖品与数量',
    eyebrowLog: '开箱记录',
    titleLog: '开盒流水与审计榜单',
    themeLabel: '容器样式',
    themeBlindbox: '潮玩盲盒',
    themeEgg: '幸运金蛋',
    themeChest: '神秘宝箱',
    themeEnvelope: '新春红包',
    gridSizeLabel: '格子总数',
    reshuffleBtn: '加密洗牌重开',
    revealAllBtn: '全部揭晓',
    peekOn: '主持人透视：开',
    peekOff: '主持人透视',
    soundOn: '音效开启',
    soundOff: '已静音',
    prizesLabel: '每行一项（数量写法：奖品 * 3；行首加 ! 标记为特等奖）',
    prizesHint: '未填满的格子将自动补齐为「谢谢参与」空盒',
    presetsLabel: '场景预设',
    presetParty: '年会砸金蛋',
    presetClass: '课堂奖励盒',
    presetEnvelope: '拼手气红包墙',
    statOpened: '已开盒数',
    statRemaining: '剩余未开',
    statGrandLeft: '剩余大奖',
    statLast: '刚刚开出',
    emptySlotText: '谢谢参与',
    tierGrand: '特等奖',
    tierRare: '惊喜奖',
    tierStandard: '常规奖',
    tierEmpty: '空盒',
    tapToOpen: '点击开启',
    latestReveal: '最新揭晓',
    exportCsv: '导出 CSV',
    copyMd: '复制 Markdown',
    clearLog: '清空记录',
    noLog: '点击上方任意编号盲盒或金蛋即可揭晓内容并记录开奖日志。',
    colStep: '序号',
    colBox: '编号',
    colResult: '开出内容',
    colTier: '等级',
    colTime: '时间',
    sampleParty:
      '!特等奖：降噪耳机 * 1\n!隐藏款机械键盘 * 1\n精品咖啡券 * 3\n桌搭潮玩盲盒 * 4\n定制贴纸礼包 * 4',
    sampleClass:
      '!免作业金牌 * 2\n自选同桌卡 * 3\n平时分 +5 分 * 4\n小零食大礼包 * 3',
    sampleEnvelope:
      '!888 元手气王 * 1\n!200 元大红包 * 2\n66 元顺顺红包 * 4\n20 元开心红包 * 5\n8.8 元彩头红包 * 4',
  },
  ja: {
    eyebrowBoard: 'インタラクティブ抽選ボード',
    titleBoard: 'ブラインドボックス＆金卵抽選',
    eyebrowSetup: '景品プール設定',
    titleSetup: 'ボックス数と景品構成',
    eyebrowLog: '開封ログ',
    titleLog: '抽選結果履歴',
    themeLabel: 'デザイン',
    themeBlindbox: 'ブラインドボックス',
    themeEgg: '金の卵',
    themeChest: '宝箱',
    themeEnvelope: 'お年玉袋',
    gridSizeLabel: 'ボックス総数',
    reshuffleBtn: '暗号シャッフル再生成',
    revealAllBtn: 'すべて開封',
    peekOn: '司会者プレビュー: ON',
    peekOff: '司会者プレビュー',
    soundOn: '効果音 ON',
    soundOff: 'ミュート',
    prizesLabel: '1行に1景品（個数指定：景品名 * 3、先頭に ! で特賞）',
    prizesHint: '余った枠は自動でハズレ枠として暗号シャッフル配置されます',
    presetsLabel: 'プリセット',
    presetParty: 'イベント抽選',
    presetClass: '授業ご褒美',
    presetEnvelope: 'お年玉ボード',
    statOpened: '開封済み',
    statRemaining: '残り枠',
    statGrandLeft: '残り特賞',
    statLast: '直近の結果',
    emptySlotText: 'ハズレ（また挑戦）',
    tierGrand: '特賞',
    tierRare: 'レア',
    tierStandard: '当たり',
    tierEmpty: 'ハズレ',
    tapToOpen: 'クリックで開封',
    latestReveal: '直近の開封',
    exportCsv: 'CSV 書き出し',
    copyMd: 'Markdown コピー',
    clearLog: 'ログ消去',
    noLog: '番号付きボックスをクリックすると開封結果がここに記録されます。',
    colStep: '順',
    colBox: '番号',
    colResult: '結果',
    colTier: 'ランク',
    colTime: '時刻',
    sampleParty:
      '!特賞：ノイキャンヘッドホン * 1\n!シークレット賞 * 1\nカフェギフト券 * 3\n限定フィギュア * 4\nステッカーセット * 4',
    sampleClass:
      '!宿題フリーパス * 2\n席選び権 * 3\nボーナス +5点 * 4\nお菓子パック * 3',
    sampleEnvelope:
      '!10,000円 当たり * 1\n!5,000円 当たり * 2\n1,000円 * 4\n500円 * 5\n100円 * 4',
  },
}

function cryptoRandInt(maxExclusive: number): number {
  const buf = new Uint32Array(1)
  crypto.getRandomValues(buf)
  return buf[0] % maxExclusive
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

  // CSPRNG Fisher-Yates shuffle
  for (let i = pool.length - 1; i > 0; i--) {
    const j = cryptoRandInt(i + 1)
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

  const tierLabel = (tier: PrizeTier) =>
    tier === 'grand'
      ? t.tierGrand
      : tier === 'rare'
        ? t.tierRare
        : tier === 'standard'
          ? t.tierStandard
          : t.tierEmpty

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

  const markdownLog = useMemo(() => {
    if (logs.length === 0) return ''
    const head = `| ${t.colStep} | ${t.colBox} | ${t.colResult} | ${t.colTier} | ${t.colTime} |\n| --- | --- | --- | --- | --- |`
    const rows = logs.map(
      (l) => `| ${l.step} | #${l.boxNo} | ${l.label} | ${tierLabel(l.tier)} | ${l.time} |`,
    )
    return [head, ...rows].join('\n')
  }, [logs, t])

  const exportCsv = () => {
    if (logs.length === 0) return
    const lines = [
      'Step,BoxNo,Result,Tier,Time',
      ...logs.map((l) => `${l.step},${l.boxNo},"${l.label.replaceAll('"', '""')}",${l.tier},${l.time}`),
    ]
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'mystery-box-results.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile label={t.statOpened} value={`${openedCount} / ${cells.length}`} />
        <StatTile label={t.statRemaining} value={cells.length - openedCount} />
        <StatTile label={t.statGrandLeft} value={grandLeft} />
        <StatTile label={t.statLast} value={lastLog ? `#${lastLog.boxNo} ${lastLog.label}` : '—'} />
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <ToolPanel
          eyebrow={t.eyebrowBoard}
          title={t.titleBoard}
          actions={
            <div className="flex flex-wrap items-center gap-1.5">
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => setHostPeek((p) => !p)}
              >
                {hostPeek ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                <span>{hostPeek ? t.peekOn : t.peekOff}</span>
              </ToolButton>
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => setSoundEnabled((s) => !s)}
              >
                {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
                <span>{soundEnabled ? t.soundOn : t.soundOff}</span>
              </ToolButton>
            </div>
          }
        >
          <div className="space-y-3">
            {lastLog && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--pt-accent)] bg-[var(--pt-surface-alt)] px-3.5 py-2.5">
                <div className="flex items-center gap-2 text-xs">
                  <Gift className="h-4 w-4 text-[var(--pt-accent)]" />
                  <span className="text-[var(--pt-ink-muted)]">
                    {t.latestReveal} #{lastLog.boxNo}:
                  </span>
                  <span className="text-sm font-bold text-[var(--pt-ink)]">{lastLog.label}</span>
                </div>
                <ToolBadge tone={tierTone(lastLog.tier)}>{tierLabel(lastLog.tier)}</ToolBadge>
              </div>
            )}

            <div className={`grid gap-2.5 ${gridColsClass}`}>
              {cells.map((cell) => {
                const isRevealed = cell.opened
                return (
                  <button
                    key={cell.index}
                    type="button"
                    onClick={() => openBox(cell.index)}
                    className={`relative flex min-h-24 cursor-pointer flex-col items-center justify-center rounded-xl border p-2.5 text-center transition-all duration-150 ${
                      isRevealed
                        ? cell.tier === 'grand'
                          ? 'border-[var(--pt-accent)] bg-[var(--pt-surface-alt)] shadow-sm'
                          : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] opacity-90'
                        : 'border-[var(--pt-border-strong)] bg-[var(--pt-surface-elevated)] hover:-translate-y-0.5 hover:border-[var(--pt-accent)]'
                    }`}
                  >
                    <span className="pt-mono absolute left-2 top-1.5 text-[0.75rem] font-bold text-[var(--pt-ink-muted)]">
                      #{cell.index}
                    </span>

                    {isRevealed ? (
                      <div className="mt-2 flex flex-col items-center gap-1">
                        <ToolBadge tone={tierTone(cell.tier)}>{tierLabel(cell.tier)}</ToolBadge>
                        <span className="line-clamp-2 text-xs font-bold text-[var(--pt-ink)]">
                          {cell.label}
                        </span>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center gap-1">
                        <span className="text-2xl leading-none" aria-hidden="true">
                          {themeGlyph}
                        </span>
                        <span className="text-[0.75rem] text-[var(--pt-ink-muted)]">
                          {hostPeek ? cell.label : t.tapToOpen}
                        </span>
                      </div>
                    )}
                  </button>
                )
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <ToolButton variant="primary" size="sm" onClick={() => rebuild(rawInput, gridSize)}>
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{t.reshuffleBtn}</span>
              </ToolButton>
              <ToolButton variant="secondary" size="sm" onClick={revealAll}>
                <Sparkles className="h-3.5 w-3.5" />
                <span>{t.revealAllBtn}</span>
              </ToolButton>
            </div>
          </div>
        </ToolPanel>

        <ToolPanel eyebrow={t.eyebrowSetup} title={t.titleSetup}>
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <ToolField label={t.themeLabel}>
                <ToolSelect
                  value={theme}
                  onChange={(e) => setTheme(e.target.value as BoxTheme)}
                >
                  <option value="blindbox">{t.themeBlindbox}</option>
                  <option value="egg">{t.themeEgg}</option>
                  <option value="chest">{t.themeChest}</option>
                  <option value="envelope">{t.themeEnvelope}</option>
                </ToolSelect>
              </ToolField>

              <ToolField label={t.gridSizeLabel}>
                <ToolSelect
                  value={gridSize}
                  onChange={(e) => {
                    const next = Number(e.target.value)
                    setGridSize(next)
                    rebuild(rawInput, next)
                  }}
                >
                  {[6, 9, 12, 16, 20, 25].map((n) => (
                    <option key={n} value={n}>
                      {n} Boxes
                    </option>
                  ))}
                </ToolSelect>
              </ToolField>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="pt-label mr-1">{t.presetsLabel}:</span>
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

            <ToolField label={t.prizesLabel} hint={t.prizesHint}>
              <ToolTextarea
                rows={8}
                value={rawInput}
                onChange={(e) => setRawInput(e.target.value)}
              />
            </ToolField>

            <ToolButton variant="secondary" size="sm" onClick={() => rebuild(rawInput, gridSize)}>
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{t.reshuffleBtn}</span>
            </ToolButton>
          </div>
        </ToolPanel>
      </div>

      <ToolPanel
        eyebrow={t.eyebrowLog}
        title={t.titleLog}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <CopyButton value={markdownLog} label={t.copyMd} />
            <ToolButton variant="ghost" size="sm" onClick={exportCsv} disabled={logs.length === 0}>
              <Download className="h-3.5 w-3.5" />
              <span>{t.exportCsv}</span>
            </ToolButton>
            <ToolButton
              variant="ghost"
              size="sm"
              onClick={() => setLogs([])}
              disabled={logs.length === 0}
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{t.clearLog}</span>
            </ToolButton>
          </div>
        }
      >
        {logs.length === 0 ? (
          <p className="py-4 text-center text-xs text-[var(--pt-ink-muted)]">{t.noLog}</p>
        ) : (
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
                    <td className="py-1.5 pr-3 pt-mono text-[var(--pt-ink-muted)]">{row.step}</td>
                    <td className="py-1.5 pr-3 pt-mono font-bold text-[var(--pt-ink)]">
                      #{row.boxNo}
                    </td>
                    <td className="py-1.5 pr-3 font-semibold text-[var(--pt-ink)]">{row.label}</td>
                    <td className="py-1.5 pr-3">
                      <ToolBadge tone={tierTone(row.tier)}>{tierLabel(row.tier)}</ToolBadge>
                    </td>
                    <td className="py-1.5 pt-mono text-[var(--pt-ink-muted)]">{row.time}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </ToolPanel>
    </div>
  )
}
