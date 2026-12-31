import { CheckCircle2, Download, Printer, RefreshCw, Sparkles } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
  ToolTextarea,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { downloadDataUrl } from '#/lib/download'

type GridSize = 3 | 4 | 5
type ModeId = 'custom' | 'classic75'

interface BingoTheme {
  id: string
  label: string
  headerBg: string
  headerText: string
  accent: string
  border: string
  cellBg: string
}

const THEMES: BingoTheme[] = [
  {
    id: 'classic-ink',
    label: 'Editorial Ink',
    headerBg: '#18181b',
    headerText: '#fafafa',
    accent: '#ef4444',
    border: '#27272a',
    cellBg: '#ffffff',
  },
  {
    id: 'cobalt',
    label: 'Cobalt Blue',
    headerBg: '#1d4ed8',
    headerText: '#ffffff',
    accent: '#2563eb',
    border: '#93c5fd',
    cellBg: '#f8fafc',
  },
  {
    id: 'emerald',
    label: 'Emerald',
    headerBg: '#047857',
    headerText: '#ffffff',
    accent: '#10b981',
    border: '#6ee7b7',
    cellBg: '#f0fdf4',
  },
  {
    id: 'rose',
    label: 'Party Rose',
    headerBg: '#be123c',
    headerText: '#ffffff',
    accent: '#f43f5e',
    border: '#fda4af',
    cellBg: '#fff1f2',
  },
]

const PRESET_LISTS: Record<string, { title: Record<LocaleId, string>; items: string[] }> = {
  icebreaker: {
    title: { en: 'TEAM ICEBREAKER BINGO', 'zh-CN': '团队破冰 BINGO', ja: 'チーム交流ビンゴ' },
    items: [
      'Speaks 3+ languages',
      'Has a pet cat or dog',
      'Drinks 2+ coffees daily',
      'Built a mechanical keyboard',
      'Loves spicy food',
      'Visited 5+ countries',
      'Plays a musical instrument',
      'Prefers dark mode',
      'Early bird (before 7 AM)',
      'Night owl (past midnight)',
      'Runs or cycles weekly',
      'Loves board games',
      'Cooks homemade meals',
      'Reads sci-fi novels',
      'Has met a celebrity',
      'Uses Vim or Neovim',
      'Collects vinyl or books',
      'Left-handed',
      'Loves hiking',
      'Never broke a bone',
      'Sings karaoke',
      'Prefers tea over coffee',
      'Has lived abroad',
      'Loves photography',
      'Watches anime',
      'Can solve a Rubik’s cube',
    ],
  },
  remote: {
    title: { en: 'REMOTE MEETING BINGO', 'zh-CN': '远程会议 BINGO', ja: 'リモート会議ビンゴ' },
    items: [
      '"You’re on mute"',
      '"Can you see my screen?"',
      'Pet appears on camera',
      '"Let’s take this offline"',
      'Echo / audio feedback',
      'Awkward 5-second silence',
      '"Sorry, my Wi-Fi froze"',
      'Someone joins 5 min late',
      '"Quick sync" lasts 45 min',
      'Loud keyboard typing',
      'Screen shares wrong tab',
      'Calendar notification chime',
      '"Let’s circle back"',
      'Coffee mug visible',
      'Someone waves goodbye',
      'Virtual background glitch',
      '"Any blockers?"',
      'Doorbell rings mid-sentence',
      'Two people speak at once',
      '"I have a hard stop"',
      'Chat link pasted twice',
      '"Can everyone hear me?"',
      'Forgot to hit Record',
      'Thumbs-up reaction storm',
      '"Next slide please"',
    ],
  },
  chineseParty: {
    title: { en: 'PARTY BINGO', 'zh-CN': '聚会破冰宾果卡', ja: 'パーティービンゴ' },
    items: [
      '会做三道以上拿手菜',
      '养过猫或狗',
      '每天必喝咖啡',
      '去过十个以上城市',
      '喜欢吃辣',
      '会一种乐器',
      '深夜不睡星人',
      '坚持每周运动',
      '手机电量常低于 20%',
      '喜欢看科幻电影',
      '玩过桌游狼人杀',
      '爱喝奶茶去冰',
      '会说两种以上方言/外语',
      '喜欢爬山徒步',
      '手机相册超一万张',
      '喜欢拼乐高或拼图',
      '早起打卡达人',
      '点外卖必看评分',
      '喜欢逛博物馆',
      '听歌必开单曲循环',
      '曾经通宵追完一部剧',
      '喜欢胶片或手机摄影',
      '随身带充电宝',
      '收藏夹吃灰超百条',
      '爱逛夜市小吃',
    ],
  },
}

function createSeededRng(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function shuffle<T>(arr: T[], rng: () => number): T[] {
  const out = [...arr]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

function generateClassic75Card(rng: () => number): string[] {
  // B: 1-15, I: 16-30, N: 31-45, G: 46-60, O: 61-75 (row-major 5x5)
  const cols = [0, 1, 2, 3, 4].map((c) => {
    const pool = Array.from({ length: 15 }, (_, i) => String(c * 15 + i + 1))
    return shuffle(pool, rng).slice(0, 5)
  })
  const cells: string[] = []
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      cells.push(cols[c][r])
    }
  }
  return cells
}

function generateCustomCard(
  items: string[],
  size: GridSize,
  rng: () => number,
): string[] {
  const total = size * size
  const centerIdx = size % 2 === 1 ? Math.floor(total / 2) : -1
  const source =
    items.length > 0 ? items : Array.from({ length: total }, (_, i) => `#${i + 1}`)

  let pool = shuffle(source, rng)
  while (pool.length < total) {
    pool = [...pool, ...shuffle(source, rng)]
  }

  const cells: string[] = Array(total).fill('')
  let ptr = 0
  for (let i = 0; i < total; i++) {
    if (i === centerIdx) continue
    cells[i] = pool[ptr++]
  }
  if (centerIdx >= 0) {
    cells[centerIdx] = pool[ptr]
  }
  return cells
}

function splitGraphemes(text: string): string[] {
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    return Array.from(segmenter.segment(text), (s) => s.segment)
  }
  return Array.from(text)
}

function countBingoLines(marked: Set<number>, size: GridSize): number {
  let lines = 0
  for (let r = 0; r < size; r++) {
    if (Array.from({ length: size }, (_, c) => r * size + c).every((idx) => marked.has(idx))) {
      lines++
    }
  }
  for (let c = 0; c < size; c++) {
    if (Array.from({ length: size }, (_, r) => r * size + c).every((idx) => marked.has(idx))) {
      lines++
    }
  }
  if (Array.from({ length: size }, (_, i) => i * size + i).every((idx) => marked.has(idx))) {
    lines++
  }
  if (
    Array.from({ length: size }, (_, i) => i * size + (size - 1 - i)).every((idx) =>
      marked.has(idx),
    )
  ) {
    lines++
  }
  return lines
}

function renderCardToPng(
  title: string,
  cells: string[],
  size: GridSize,
  theme: BingoTheme,
  cardNum: number,
  showBingoLetters: boolean,
): string {
  const cardW = 900
  const headerH = showBingoLetters ? 168 : 112
  const pad = 44
  const gridSizePx = cardW - pad * 2
  const cardH = headerH + gridSizePx + pad + 32

  const canvas = document.createElement('canvas')
  canvas.width = cardW
  canvas.height = cardH
  const ctx = canvas.getContext('2d')
  if (!ctx) return ''

  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, cardW, cardH)

  // Header bar
  ctx.fillStyle = theme.headerBg
  ctx.fillRect(0, 0, cardW, headerH)

  ctx.fillStyle = theme.headerText
  ctx.font = '800 34px system-ui, -apple-system, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(title || 'BINGO', cardW / 2, showBingoLetters ? 52 : headerH / 2)

  if (showBingoLetters && size === 5) {
    const letters = ['B', 'I', 'N', 'G', 'O']
    const colW = gridSizePx / 5
    ctx.font = '900 38px "JetBrains Mono", monospace'
    letters.forEach((ch, idx) => {
      ctx.fillText(ch, pad + colW * idx + colW / 2, 126)
    })
  }

  const cellW = gridSizePx / size
  const cellH = gridSizePx / size
  const startY = headerH + 16

  cells.forEach((text, idx) => {
    const r = Math.floor(idx / size)
    const c = idx % size
    const x = pad + c * cellW
    const y = startY + r * cellH

    ctx.fillStyle = theme.cellBg
    ctx.fillRect(x, y, cellW, cellH)
    ctx.strokeStyle = theme.border
    ctx.lineWidth = 3
    ctx.strokeRect(x, y, cellW, cellH)

    // Word wrap
    ctx.fillStyle = '#18181b'
    const isShort = splitGraphemes(text).length <= 4
    const fontSize = isShort ? Math.round(cellW * 0.28) : size === 5 ? 18 : size === 4 ? 22 : 26
    ctx.font = `${isShort ? '800' : '600'} ${fontSize}px system-ui, -apple-system, sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'

    const maxW = cellW - 20
    const words = text.includes(' ') ? text.split(' ') : splitGraphemes(text)
    const lines: string[] = []
    let current = ''
    const joiner = text.includes(' ') ? ' ' : ''
    for (const w of words) {
      const next = current ? `${current}${joiner}${w}` : w
      if (ctx.measureText(next).width <= maxW) {
        current = next
      } else {
        if (current) lines.push(current)
        current = w
      }
    }
    if (current) lines.push(current)

    const lh = fontSize * 1.28
    const visible = lines.slice(0, 4)
    const blockH = visible.length * lh
    visible.forEach((ln, li) => {
      ctx.fillText(ln, x + cellW / 2, y + cellH / 2 - blockH / 2 + lh * li + lh / 2)
    })
  })

  // Footer
  ctx.fillStyle = '#71717a'
  ctx.font = '600 16px "JetBrains Mono", monospace'
  ctx.textAlign = 'right'
  ctx.fillText(`CARD #${cardNum}`, cardW - pad, cardH - 18)

  return canvas.toDataURL('image/png')
}

const COPY: Record<
  LocaleId,
  {
    configTitle: string
    cardsTitle: string
    mode: string
    modeCustom: string
    modeClassic: string
    gridSize: string
    cardCount: string
    cardTitle: string
    theme: string
    freeSpace: string
    freeLabel: string
    wordPool: string
    wordPoolHint: string
    shuffleAll: string
    printAll: string
    downloadCard: string
    presetIcebreaker: string
    presetRemote: string
    presetParty: string
    playHint: string
    bingoCount: string
    cardLabel: string
  }
> = {
  en: {
    configTitle: 'Bingo Card Generator Settings',
    cardsTitle: 'Generated Bingo Cards (Interactive Play + Export)',
    mode: 'Card Mode',
    modeCustom: 'Custom Word / Theme Pool',
    modeClassic: 'Classic 75-Ball Numbers (B-I-N-G-O)',
    gridSize: 'Grid Size',
    cardCount: 'Batch Count',
    cardTitle: 'Card Header Title',
    theme: 'Color Theme',
    freeSpace: 'Include Center FREE Space',
    freeLabel: 'Center Space Label',
    wordPool: 'Custom Entries (one per line)',
    wordPoolHint: 'Need at least grid cells minus 1 for no repeats',
    shuffleAll: 'Regenerate & Shuffle',
    printAll: 'Print Cards',
    downloadCard: 'PNG',
    presetIcebreaker: 'Icebreaker',
    presetRemote: 'Remote Meeting',
    presetParty: 'CN Party',
    playHint: 'Click any cell on a card to stamp / daub it live — completed BINGO lines are counted automatically.',
    bingoCount: 'BINGO Lines',
    cardLabel: 'Card',
  },
  'zh-CN': {
    configTitle: '宾果卡参数与词库配置',
    cardsTitle: '生成的宾果卡（支持直接点击打卡与导出）',
    mode: '生成模式',
    modeCustom: '自定义词条主题',
    modeClassic: '经典 75 球数字 (B-I-N-G-O)',
    gridSize: '网格规格',
    cardCount: '批量生成张数',
    cardTitle: '卡片顶部标题',
    theme: '配色主题',
    freeSpace: '中心格设为 FREE 免填格',
    freeLabel: '中心格文字',
    wordPool: '自定义词条列表（每行一条）',
    wordPoolHint: '词条数 ≥ 格子数即可避免单张卡内重复',
    shuffleAll: '重新洗牌生成',
    printAll: '打印全部',
    downloadCard: '导出 PNG',
    presetIcebreaker: '英文破冰',
    presetRemote: '远程会议',
    presetParty: '中文聚会破冰',
    playHint: '点击卡片上的任意格子可直接标记打卡，系统会自动实时判定横向、纵向与对角线 BINGO 连线！',
    bingoCount: 'BINGO 连线',
    cardLabel: '卡片',
  },
  ja: {
    configTitle: 'ビンゴカード作成設定',
    cardsTitle: '生成されたビンゴカード（クリックで穴あけ可能）',
    mode: 'カード形式',
    modeCustom: 'カスタム単語リスト',
    modeClassic: 'クラシック 75 番 (B-I-N-G-O)',
    gridSize: 'グリッドサイズ',
    cardCount: '生成枚数',
    cardTitle: 'カードタイトル',
    theme: 'カラーテーマ',
    freeSpace: '中央を FREE マスにする',
    freeLabel: '中央マス表記',
    wordPool: 'カスタム項目（1行に1つ）',
    wordPoolHint: 'マス数以上の項目があると重複なしで配置できます',
    shuffleAll: 'シャッフル再生成',
    printAll: '印刷',
    downloadCard: 'PNG保存',
    presetIcebreaker: '交流ネタ',
    presetRemote: 'リモート会議',
    presetParty: '中国語パーティー',
    playHint: '各マスをクリックするとリアルタイムでスタンプでき、タテ・ヨコ・ナナメのビンゴ本数を自動カウントします。',
    bingoCount: 'ビンゴ数',
    cardLabel: 'カード',
  },
}

export function BingoCardGeneratorTool() {
  const { locale } = useI18n()
  const copy = useLocalizedCopy(COPY)

  const [mode, setMode] = useState<ModeId>('custom')
  const [size, setSize] = useState<GridSize>(5)
  const [cardCount, setCardCount] = useState(4)
  const [cardTitle, setCardTitle] = useState(PRESET_LISTS.icebreaker.title[locale])
  const [themeId, setThemeId] = useState('classic-ink')
  const [freeCenter, setFreeCenter] = useState(true)
  const [freeLabel, setFreeLabel] = useState('FREE ★')
  const [poolText, setPoolText] = useState(PRESET_LISTS.icebreaker.items.join('\n'))
  const [seed, setSeed] = useState(1)
  const [stamps, setStamps] = useState<Record<number, number[]>>({})

  const effectiveSize: GridSize = mode === 'classic75' ? 5 : size
  const theme = useMemo(() => THEMES.find((t) => t.id === themeId) ?? THEMES[0], [themeId])

  const parsedItems = useMemo(
    () =>
      poolText
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean),
    [poolText],
  )

  const centerIdx =
    effectiveSize % 2 === 1 && freeCenter ? Math.floor((effectiveSize * effectiveSize) / 2) : -1

  const cards = useMemo(() => {
    const safeCount = Math.min(20, Math.max(1, Math.floor(cardCount)))
    return Array.from({ length: safeCount }, (_, cardIdx) => {
      const cardSeed = (Math.imul(seed, 2654435761) ^ Math.imul(cardIdx + 1, 2246822519)) >>> 0
      const rng = createSeededRng(cardSeed)
      return mode === 'classic75'
        ? generateClassic75Card(rng)
        : generateCustomCard(parsedItems, effectiveSize, rng)
    })
  }, [seed, cardCount, mode, parsedItems, effectiveSize])

  const getDisplayCells = (cells: string[]): string[] => {
    if (centerIdx < 0) return cells
    return cells.map((cell, idx) => (idx === centerIdx ? freeLabel : cell))
  }

  const applyPreset = (key: keyof typeof PRESET_LISTS) => {
    const p = PRESET_LISTS[key]
    setMode('custom')
    setCardTitle(p.title[locale] ?? p.title.en)
    setPoolText(p.items.join('\n'))
    setStamps({})
    setSeed((s) => s + 1)
  }

  const toggleStamp = (cardIdx: number, cellIdx: number) => {
    setStamps((prev) => {
      const cur = new Set(prev[cardIdx] ?? [])
      if (cur.has(cellIdx)) cur.delete(cellIdx)
      else cur.add(cellIdx)
      return { ...prev, [cardIdx]: Array.from(cur) }
    })
  }

  const handleDownloadCard = (cardIdx: number) => {
    const dataUrl = renderCardToPng(
      cardTitle,
      getDisplayCells(cards[cardIdx]),
      effectiveSize,
      theme,
      cardIdx + 1,
      mode === 'classic75',
    )
    if (!dataUrl) return
    downloadDataUrl(dataUrl, `bingo-card-${cardIdx + 1}.png`, { brand: true })
  }

  return (
    <div className="space-y-4">
      <ToolPanel
        title={copy.configTitle}
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            <ToolButton variant="ghost" size="sm" onClick={() => applyPreset('icebreaker')}>
              <Sparkles className="h-3.5 w-3.5" />
              <span>{copy.presetIcebreaker}</span>
            </ToolButton>
            <ToolButton variant="ghost" size="sm" onClick={() => applyPreset('remote')}>
              <span>{copy.presetRemote}</span>
            </ToolButton>
            <ToolButton variant="ghost" size="sm" onClick={() => applyPreset('chineseParty')}>
              <span>{copy.presetParty}</span>
            </ToolButton>
            <ToolButton
              variant="primary"
              size="sm"
              onClick={() => {
                setStamps({})
                setSeed((s) => s + 1)
              }}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>{copy.shuffleAll}</span>
            </ToolButton>
          </div>
        }
      >
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-6">
            <div className="grid gap-3 sm:grid-cols-2">
              <ToolField label={copy.mode}>
                <ToolSelect
                  value={mode}
                  onChange={(e) => {
                    setMode(e.target.value as ModeId)
                    setStamps({})
                  }}
                >
                  <option value="custom">{copy.modeCustom}</option>
                  <option value="classic75">{copy.modeClassic}</option>
                </ToolSelect>
              </ToolField>

              <ToolField label={copy.gridSize}>
                <ToolSelect
                  value={String(effectiveSize)}
                  disabled={mode === 'classic75'}
                  onChange={(e) => {
                    setSize(Number(e.target.value) as GridSize)
                    setStamps({})
                  }}
                >
                  <option value="3">3 × 3 (9)</option>
                  <option value="4">4 × 4 (16)</option>
                  <option value="5">5 × 5 (25)</option>
                </ToolSelect>
              </ToolField>

              <ToolField label={copy.cardCount}>
                <ToolInput
                  type="number"
                  min={1}
                  max={20}
                  value={cardCount}
                  onChange={(e) => {
                    const nextCount = Math.min(
                      20,
                      Math.max(1, Math.floor(Number(e.target.value) || 1)),
                    )
                    setCardCount(nextCount)
                    setStamps((prev) => {
                      const pruned: Record<number, number[]> = {}
                      for (const [k, v] of Object.entries(prev)) {
                        const idx = Number(k)
                        if (idx >= 0 && idx < nextCount) pruned[idx] = v
                      }
                      return pruned
                    })
                  }}
                />
              </ToolField>

              <ToolField label={copy.theme}>
                <ToolSelect value={themeId} onChange={(e) => setThemeId(e.target.value)}>
                  {THEMES.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </ToolSelect>
              </ToolField>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <ToolField label={copy.cardTitle}>
                <ToolInput value={cardTitle} onChange={(e) => setCardTitle(e.target.value)} />
              </ToolField>
              <ToolField label={copy.freeLabel}>
                <ToolInput
                  value={freeLabel}
                  disabled={!freeCenter || effectiveSize === 4}
                  onChange={(e) => setFreeLabel(e.target.value)}
                />
              </ToolField>
            </div>

            {effectiveSize !== 4 && (
              <ToolToggle checked={freeCenter} onChange={setFreeCenter} label={copy.freeSpace} />
            )}
          </div>

          <div className="lg:col-span-6">
            <ToolField
              label={`${copy.wordPool} (${parsedItems.length})`}
              hint={copy.wordPoolHint}
            >
              <ToolTextarea
                rows={9}
                disabled={mode === 'classic75'}
                value={poolText}
                onChange={(e) => {
                  setPoolText(e.target.value)
                  setStamps({})
                }}
                className="text-xs leading-relaxed"
              />
            </ToolField>
          </div>
        </div>
      </ToolPanel>

      <ToolPanel
        title={`${copy.cardsTitle} (${cards.length})`}
        actions={
          <ToolButton variant="secondary" size="sm" onClick={() => window.print()}>
            <Printer className="h-3.5 w-3.5" />
            <span>{copy.printAll}</span>
          </ToolButton>
        }
      >
        <p className="mb-3 text-xs text-[var(--pt-ink-muted)]">{copy.playHint}</p>

        <div className="grid gap-4 md:grid-cols-2">
          {cards.map((rawCells, cardIdx) => {
            const cells = getDisplayCells(rawCells)
            const marked = new Set<number>(stamps[cardIdx] ?? [])
            if (centerIdx >= 0) marked.add(centerIdx)
            const bingos = countBingoLines(marked, effectiveSize)

            return (
              <div
                key={`${seed}-${cardIdx}`}
                className="overflow-hidden border-2 bg-white shadow-sm"
                style={{ borderColor: theme.border }}
              >
                <div
                  className="flex items-center justify-between px-3 py-2.5"
                  style={{ background: theme.headerBg, color: theme.headerText }}
                >
                  <span className="truncate text-xs font-extrabold tracking-wide uppercase">
                    {cardTitle || 'BINGO'}
                  </span>
                  <div className="flex items-center gap-2">
                    {bingos > 0 && (
                      <ToolBadge tone="success">
                        <CheckCircle2 className="h-3 w-3" />
                        <span>{`${bingos} ${copy.bingoCount}`}</span>
                      </ToolBadge>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDownloadCard(cardIdx)}
                      className="inline-flex cursor-pointer items-center gap-1 border border-white/30 bg-white/15 px-2 py-0.5 text-xs font-semibold text-white hover:bg-white/25"
                    >
                      <Download className="h-3 w-3" />
                      <span>{copy.downloadCard}</span>
                    </button>
                  </div>
                </div>

                {mode === 'classic75' && (
                  <div
                    className="grid grid-cols-5 border-b text-center pt-mono text-sm font-black"
                    style={{
                      background: theme.headerBg,
                      color: theme.headerText,
                      borderColor: theme.border,
                    }}
                  >
                    {['B', 'I', 'N', 'G', 'O'].map((ch) => (
                      <div key={ch} className="py-1">
                        {ch}
                      </div>
                    ))}
                  </div>
                )}

                <div
                  className="grid"
                  style={{ gridTemplateColumns: `repeat(${effectiveSize}, minmax(0, 1fr))` }}
                >
                  {cells.map((cell, ci) => {
                    const isMarked = marked.has(ci)
                    const isCenter = ci === centerIdx
                    return (
                      <button
                        key={ci}
                        type="button"
                        onClick={() => toggleStamp(cardIdx, ci)}
                        className="relative flex aspect-square cursor-pointer items-center justify-center border p-1.5 text-center text-xs leading-tight font-semibold transition"
                        style={{
                          borderColor: theme.border,
                          background: isMarked ? `${theme.accent}22` : theme.cellBg,
                          color: '#18181b',
                        }}
                      >
                        {isMarked && (
                          <span
                            className="pointer-events-none absolute inset-1.5 rounded-full border-2 opacity-60"
                            style={{ borderColor: theme.accent }}
                          />
                        )}
                        <span className={isCenter ? 'font-black' : ''}>{cell}</span>
                      </button>
                    )
                  })}
                </div>

                <div className="flex items-center justify-between bg-zinc-50 px-3 py-1 pt-mono text-[0.75rem] text-zinc-500">
                  <span>{`${copy.cardLabel} #${cardIdx + 1}`}</span>
                  <span>{`${effectiveSize}×${effectiveSize}`}</span>
                </div>
              </div>
            )
          })}
        </div>
      </ToolPanel>
    </div>
  )
}
