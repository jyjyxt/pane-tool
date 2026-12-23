import { RotateCcw, Shuffle, Spade, Volume2, VolumeX } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import {
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolSelect,
  ToolToggle,
  cn,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { shuffleArray } from '#/tools/random/randomEngine'
import { playCardDealSound } from '#/tools/random/randomSound'

type Suit = 'spades' | 'hearts' | 'diamonds' | 'clubs' | 'joker'

interface PlayingCard {
  id: string
  rank: string
  suit: Suit
  symbol: string
  isRed: boolean
  deckIndex: number
}

const SUITS: ReadonlyArray<{ suit: Suit; symbol: string; isRed: boolean }> = [
  { suit: 'spades', symbol: '♠', isRed: false },
  { suit: 'hearts', symbol: '♥', isRed: true },
  { suit: 'diamonds', symbol: '♦', isRed: true },
  { suit: 'clubs', symbol: '♣', isRed: false },
]

const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'] as const

function createShuffledShoe(deckCount: number, includeJokers: boolean): PlayingCard[] {
  const cards: PlayingCard[] = []
  for (let d = 1; d <= deckCount; d++) {
    for (const s of SUITS) {
      for (const rank of RANKS) {
        cards.push({
          id: `${d}-${s.suit}-${rank}`,
          rank,
          suit: s.suit,
          symbol: s.symbol,
          isRed: s.isRed,
          deckIndex: d,
        })
      }
    }
    if (includeJokers) {
      cards.push({
        id: `${d}-joker-red`,
        rank: 'JOKER',
        suit: 'joker',
        symbol: '★',
        isRed: true,
        deckIndex: d,
      })
      cards.push({
        id: `${d}-joker-black`,
        rank: 'JOKER',
        suit: 'joker',
        symbol: '☆',
        isRed: false,
        deckIndex: d,
      })
    }
  }
  return shuffleArray(cards)
}

const COPY: Record<
  LocaleId,
  {
    tableEyebrow: string
    tableTitle: string
    controlsEyebrow: string
    controlsTitle: string
    historyEyebrow: string
    historyTitle: string
    drawOne: string
    dealHand: (n: number) => string
    reshuffle: string
    deckCountLabel: string
    includeJokers: string
    remainingLabel: string
    drawnLabel: string
    totalShoeLabel: string
    emptyTable: string
    shoeEmpty: string
    soundOn: string
    soundOff: string
    copyDrawn: string
  }
> = {
  en: {
    tableEyebrow: 'Virtual Card Table',
    tableTitle: 'Playing Card Drawer',
    controlsEyebrow: 'Shoe Configuration',
    controlsTitle: 'Deck Options',
    historyEyebrow: 'Dealt Cards',
    historyTitle: 'Card Pile',
    drawOne: 'Draw 1 Card',
    dealHand: (n) => `Deal ${n}`,
    reshuffle: 'Reshuffle Shoe',
    deckCountLabel: 'Number of Decks',
    includeJokers: 'Include 2 Jokers per deck (54 cards)',
    remainingLabel: 'Remaining',
    drawnLabel: 'Drawn',
    totalShoeLabel: 'Total Cards',
    emptyTable: 'Draw a card or deal a hand from the shuffled shoe.',
    shoeEmpty: 'Shoe is empty — click Reshuffle to start a fresh deck.',
    soundOn: 'Sound On',
    soundOff: 'Muted',
    copyDrawn: 'Copy Hand',
  },
  'zh-CN': {
    tableEyebrow: '虚拟发牌台',
    tableTitle: '扑克牌抽取与发牌',
    controlsEyebrow: '牌靴设置',
    controlsTitle: '牌堆选项',
    historyEyebrow: '已抽牌面',
    historyTitle: '出牌记录',
    drawOne: '抽 1 张牌',
    dealHand: (n) => `发 ${n} 张手牌`,
    reshuffle: '重新洗牌',
    deckCountLabel: '副数（多副牌）',
    includeJokers: '包含大小王（每副 54 张）',
    remainingLabel: '剩余牌数',
    drawnLabel: '已抽取',
    totalShoeLabel: '牌靴总张数',
    emptyTable: '点击抽牌或发手牌，所有洗牌均采用 Fisher-Yates 真随机算法。',
    shoeEmpty: '牌堆已抽空，请点击「重新洗牌」重置牌靴。',
    soundOn: '音效开',
    soundOff: '静音',
    copyDrawn: '复制手牌',
  },
  ja: {
    tableEyebrow: 'バーチャルカードテーブル',
    tableTitle: 'トランプドロー・配札',
    controlsEyebrow: 'デッキ設定',
    controlsTitle: '山札オプション',
    historyEyebrow: '引いたカード',
    historyTitle: 'ドロー履歴',
    drawOne: '1枚引く',
    dealHand: (n) => `${n}枚配る`,
    reshuffle: 'シャッフルし直す',
    deckCountLabel: 'デッキ数',
    includeJokers: 'ジョーカー2枚を含める（54枚）',
    remainingLabel: '残り枚数',
    drawnLabel: 'ドロー済',
    totalShoeLabel: '山札総数',
    emptyTable: 'カードを引くかハンドを配ってください。',
    shoeEmpty: '山札が空です。「シャッフルし直す」でリセットできます。',
    soundOn: '効果音オン',
    soundOff: 'ミュート',
    copyDrawn: '結果をコピー',
  },
}

function CardVisual({ card, highlight }: { card: PlayingCard; highlight?: boolean }) {
  return (
    <div
      className={cn(
        'relative flex h-32 w-22 flex-col justify-between border-2 bg-[var(--pt-surface-elevated)] p-2 shadow-sm transition-transform',
        highlight ? 'border-[var(--pt-accent)] -translate-y-0.5' : 'border-[var(--pt-border)]',
        card.isRed ? 'text-[#c0392b]' : 'text-[var(--pt-ink)]',
      )}
    >
      <div className="flex flex-col leading-none">
        <span className={cn('pt-mono font-bold', card.suit === 'joker' ? 'text-[0.75rem]' : 'text-sm')}>
          {card.rank}
        </span>
        <span className="text-sm">{card.symbol}</span>
      </div>
      <div className="self-center text-3xl leading-none">{card.symbol}</div>
      <div className="flex rotate-180 flex-col leading-none">
        <span className={cn('pt-mono font-bold', card.suit === 'joker' ? 'text-[0.75rem]' : 'text-sm')}>
          {card.rank}
        </span>
        <span className="text-sm">{card.symbol}</span>
      </div>
    </div>
  )
}

function safePlayCardDealSound(muted: boolean): void {
  try {
    playCardDealSound(muted)
  } catch {
    // ignore unavailable or restricted AudioContext
  }
}

export function CardDrawerTool() {
  const copy = useLocalizedCopy(COPY)
  const [deckCount, setDeckCount] = useState(1)
  const [includeJokers, setIncludeJokers] = useState(false)
  const [muted, setMuted] = useState(false)
  const [shoe, setShoe] = useState<PlayingCard[]>(() => createShuffledShoe(1, false))
  const [hand, setHand] = useState<PlayingCard[]>([])
  const [discarded, setDiscarded] = useState<PlayingCard[]>([])

  const rebuildShoe = useCallback(
    (nextDecks: number, nextJokers: boolean) => {
      setShoe(createShuffledShoe(nextDecks, nextJokers))
      setHand([])
      setDiscarded([])
      safePlayCardDealSound(muted)
    },
    [muted],
  )

  const deal = useCallback(
    (count: number) => {
      if (shoe.length === 0) return
      const take = Math.min(count, shoe.length)
      const drawn = shoe.slice(0, take)
      const rest = shoe.slice(take)
      setShoe(rest)
      setHand(drawn)
      setDiscarded((prev) => [...drawn, ...prev])
      safePlayCardDealSound(muted)
    },
    [muted, shoe],
  )

  const totalCards = deckCount * (includeJokers ? 54 : 52)
  const suitCounts = useMemo(() => {
    const map: Record<Suit, number> = { spades: 0, hearts: 0, diamonds: 0, clubs: 0, joker: 0 }
    for (const c of shoe) map[c.suit]++
    return map
  }, [shoe])

  const handText = hand.map((c) => `${c.rank}${c.symbol}`).join(' ')

  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <ToolPanel
          eyebrow={copy.tableEyebrow}
          title={copy.tableTitle}
          actions={
            <div className="flex items-center gap-2">
              {handText && <CopyButton value={handText} label={copy.copyDrawn} />}
              <ToolButton variant="ghost" size="sm" onClick={() => setMuted((m) => !m)}>
                {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                <span>{muted ? copy.soundOff : copy.soundOn}</span>
              </ToolButton>
            </div>
          }
        >
          <div className="flex min-h-[220px] flex-col items-center justify-center border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-5">
            {hand.length > 0 ? (
              <div className="flex flex-wrap items-center justify-center gap-3">
                {hand.map((card, idx) => (
                  <CardVisual key={card.id} card={card} highlight={idx === hand.length - 1} />
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2 py-8 text-center">
                <Spade className="h-10 w-10 text-[var(--pt-ink-muted)] opacity-60" />
                <p className="text-xs text-[var(--pt-ink-muted)]">
                  {shoe.length === 0 ? copy.shoeEmpty : copy.emptyTable}
                </p>
              </div>
            )}
          </div>

          {shoe.length === 0 && (
            <p className="mt-3 text-center text-xs font-medium text-[var(--pt-danger)]">
              {copy.shoeEmpty}
            </p>
          )}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-2">
              <ToolButton
                variant="primary"
                onClick={() => deal(1)}
                disabled={shoe.length === 0}
              >
                <Spade className="h-4 w-4" />
                <span>{copy.drawOne}</span>
              </ToolButton>
              {[2, 5, 7].map((n) => (
                <ToolButton
                  key={n}
                  variant="secondary"
                  onClick={() => deal(n)}
                  disabled={shoe.length === 0}
                >
                  {copy.dealHand(n)}
                </ToolButton>
              ))}
            </div>
            <ToolButton
              variant="ghost"
              onClick={() => rebuildShoe(deckCount, includeJokers)}
            >
              <Shuffle className="h-3.5 w-3.5" />
              <span>{copy.reshuffle}</span>
            </ToolButton>
          </div>
        </ToolPanel>

        <ToolPanel eyebrow={copy.controlsEyebrow} title={copy.controlsTitle}>
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-2.5">
              <StatTile label={copy.remainingLabel} value={shoe.length} />
              <StatTile label={copy.drawnLabel} value={discarded.length} />
              <StatTile label={copy.totalShoeLabel} value={totalCards} />
            </div>

            <div className="flex flex-wrap gap-1.5">
              <ToolBadge>♠ {suitCounts.spades}</ToolBadge>
              <ToolBadge>♥ {suitCounts.hearts}</ToolBadge>
              <ToolBadge>♦ {suitCounts.diamonds}</ToolBadge>
              <ToolBadge>♣ {suitCounts.clubs}</ToolBadge>
              {includeJokers && <ToolBadge>★ {suitCounts.joker}</ToolBadge>}
            </div>

            <ToolField label={copy.deckCountLabel}>
              <ToolSelect
                value={deckCount}
                onChange={(e) => {
                  const next = Number(e.target.value)
                  setDeckCount(next)
                  rebuildShoe(next, includeJokers)
                }}
              >
                {[1, 2, 4, 6, 8].map((n) => (
                  <option key={n} value={n}>
                    {n} × {includeJokers ? 54 : 52}
                  </option>
                ))}
              </ToolSelect>
            </ToolField>

            <ToolToggle
              checked={includeJokers}
              onChange={(next) => {
                setIncludeJokers(next)
                rebuildShoe(deckCount, next)
              }}
              label={copy.includeJokers}
            />
          </div>
        </ToolPanel>
      </div>

      {discarded.length > 0 && (
        <ToolPanel
          eyebrow={copy.historyEyebrow}
          title={copy.historyTitle}
          actions={
            <ToolButton
              variant="ghost"
              size="sm"
              onClick={() => rebuildShoe(deckCount, includeJokers)}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{copy.reshuffle}</span>
            </ToolButton>
          }
        >
          <div className="flex flex-wrap gap-1.5">
            {discarded.map((card) => (
              <span
                key={card.id}
                className={cn(
                  'pt-mono inline-flex items-center border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-2 py-1 text-xs font-bold',
                  card.isRed ? 'text-[#c0392b]' : 'text-[var(--pt-ink)]',
                )}
              >
                {card.rank}
                {card.symbol}
              </span>
            ))}
          </div>
        </ToolPanel>
      )}
    </div>
  )
}
