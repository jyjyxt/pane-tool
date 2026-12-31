import {
  RotateCcw,
  Shuffle,
  SlidersHorizontal,
  Spade,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  CopyButton,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolToggle,
  cn,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { shuffleArray } from '#/tools/random/randomEngine'
import { playCardDealSound } from '#/tools/random/randomSound'
import { isTypingTarget } from '#/tools/time/timeFormat'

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
const DECK_COUNT_OPTIONS = [1, 2, 4, 6, 8] as const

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
    controlsTitle: string
    settingsBtn: string
    historyTitle: string
    drawOne: string
    dealHand: (n: number) => string
    reshuffle: string
    deckCountLabel: string
    includeJokers: string
    remainingLabel: string
    drawnLabel: string
    emptyTable: string
    shoeEmpty: string
    soundOn: string
    soundOff: string
    copyDrawn: string
    shortcutHint: string
  }
> = {
  en: {
    controlsTitle: 'Deck & Shoe Options',
    settingsBtn: 'Deck Settings',
    historyTitle: 'Card Pile',
    drawOne: 'Draw 1 Card',
    dealHand: (n) => `Deal ${n}`,
    reshuffle: 'Reshuffle',
    deckCountLabel: 'Number of Decks',
    includeJokers: 'Include 2 Jokers per deck (54 cards)',
    remainingLabel: 'Left',
    drawnLabel: 'Drawn',
    emptyTable: 'Click the table or press Space to draw from the shuffled shoe.',
    shoeEmpty: 'Shoe is empty — click Reshuffle to start a fresh deck.',
    soundOn: 'Sound On',
    soundOff: 'Muted',
    copyDrawn: 'Copy Hand',
    shortcutHint: 'Space = Draw 1 Card · R = Reshuffle',
  },
  'zh-CN': {
    controlsTitle: '牌靴与牌堆设置',
    settingsBtn: '牌堆设置',
    historyTitle: '出牌记录',
    drawOne: '抽 1 张牌',
    dealHand: (n) => `发 ${n} 张`,
    reshuffle: '重新洗牌',
    deckCountLabel: '副数（多副牌）',
    includeJokers: '包含大小王（每副 54 张）',
    remainingLabel: '剩余',
    drawnLabel: '已抽',
    emptyTable: '点击牌桌或按空格键抽牌，采用 Fisher-Yates 真随机洗牌。',
    shoeEmpty: '牌堆已抽空，请点击「重新洗牌」重置牌靴。',
    soundOn: '音效开',
    soundOff: '静音',
    copyDrawn: '复制手牌',
    shortcutHint: 'Space = 抽 1 张牌 · R = 重新洗牌',
  },
  ja: {
    controlsTitle: 'デッキ・山札オプション',
    settingsBtn: 'デッキ設定',
    historyTitle: 'ドロー履歴',
    drawOne: '1枚引く',
    dealHand: (n) => `${n}枚配る`,
    reshuffle: 'シャッフル',
    deckCountLabel: 'デッキ数',
    includeJokers: 'ジョーカー2枚を含める（54枚）',
    remainingLabel: '残り',
    drawnLabel: '済',
    emptyTable: 'テーブルをクリックするか Space キーでカードを引きます。',
    shoeEmpty: '山札が空です。「シャッフル」でリセットできます。',
    soundOn: '効果音オン',
    soundOff: 'ミュート',
    copyDrawn: '結果をコピー',
    shortcutHint: 'Space = 1枚引く · R = シャッフル',
  },
}

function CardVisual({ card, highlight }: { card: PlayingCard; highlight?: boolean }) {
  return (
    <div
      className={cn(
        'relative flex h-32 w-22 flex-col justify-between border-2 bg-[var(--pt-surface-elevated)] p-2 shadow-sm transition-transform sm:h-36 sm:w-24',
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
  const [settingsOpen, setSettingsOpen] = useState(false)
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

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isTypingTarget(event.target) || event.metaKey || event.ctrlKey || event.altKey) {
        return
      }
      if (event.code === 'Space') {
        event.preventDefault()
        deal(1)
      } else if (event.key.toLowerCase() === 'r') {
        event.preventDefault()
        rebuildShoe(deckCount, includeJokers)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [deal, deckCount, includeJokers, rebuildShoe])

  const totalCards = deckCount * (includeJokers ? 54 : 52)
  const suitCounts = useMemo(() => {
    const map: Record<Suit, number> = { spades: 0, hearts: 0, diamonds: 0, clubs: 0, joker: 0 }
    for (const c of shoe) map[c.suit]++
    return map
  }, [shoe])

  const handText = hand.map((c) => `${c.rank}${c.symbol}`).join(' ')

  return (
    <div className="flex flex-1 flex-col gap-3">
      <ToolPanel className="lg:flex lg:min-h-[calc(100svh-12.5rem)] lg:flex-col">
        {/* Compact Single-Row Studio Bar */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] pb-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <ToolBadge tone={shoe.length === 0 ? 'danger' : 'accent'}>
              {copy.remainingLabel}: {shoe.length}/{totalCards}
            </ToolBadge>

            <span className="pt-mono text-xs tabular-nums text-[var(--pt-ink-muted)]">
              {copy.drawnLabel}: <strong className="text-[var(--pt-ink)]">{discarded.length}</strong>
            </span>

            <span className="hidden pt-mono text-xs tabular-nums text-[var(--pt-ink-muted)] md:inline">
              · ♠{suitCounts.spades} <span className="text-[#c0392b]">♥{suitCounts.hearts} ♦{suitCounts.diamonds}</span> ♣{suitCounts.clubs}
              {includeJokers ? ` ★${suitCounts.joker}` : ''}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {handText && <CopyButton value={handText} label={copy.copyDrawn} />}
            <ToolButton
              variant="ghost"
              size="sm"
              onClick={() => rebuildShoe(deckCount, includeJokers)}
            >
              <Shuffle className="h-3.5 w-3.5" />
              <span>{copy.reshuffle}</span>
            </ToolButton>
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
              variant={settingsOpen ? 'secondary' : 'ghost'}
              size="sm"
              aria-expanded={settingsOpen}
              aria-label={copy.settingsBtn}
              title={copy.settingsBtn}
              onClick={() => setSettingsOpen((o) => !o)}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
            </ToolButton>
          </div>
        </div>

        {/* Collapsible Deck Options Drawer */}
        {settingsOpen && (
          <div className="mb-4 space-y-3 rounded-[var(--pt-radius-card)] border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="pt-label text-[var(--pt-ink-muted)]">{copy.controlsTitle}</span>
              <button
                type="button"
                aria-label={copy.settingsBtn}
                onClick={() => setSettingsOpen(false)}
                className="cursor-pointer rounded-full p-1 text-[var(--pt-ink-muted)] transition-colors hover:text-[var(--pt-ink)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:items-end">
              <ToolField label={copy.deckCountLabel}>
                <div className="flex flex-wrap gap-1.5">
                  {DECK_COUNT_OPTIONS.map((n) => {
                    const active = deckCount === n
                    return (
                      <button
                        key={n}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          setDeckCount(n)
                          rebuildShoe(n, includeJokers)
                        }}
                        className={cn(
                          'pt-mono cursor-pointer rounded-[var(--pt-radius-pill)] border px-2.5 py-1 text-xs font-semibold transition-colors',
                          active
                            ? 'border-[var(--pt-ink)] bg-[var(--pt-ink)] text-[var(--pt-surface-elevated)]'
                            : 'border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] text-[var(--pt-ink-soft)] hover:border-[var(--pt-border-strong)] hover:text-[var(--pt-ink)]',
                        )}
                      >
                        {n} × {includeJokers ? 54 : 52}
                      </button>
                    )
                  })}
                </div>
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

            <div className="flex flex-wrap gap-1.5 md:hidden">
              <ToolBadge>♠ {suitCounts.spades}</ToolBadge>
              <ToolBadge>♥ {suitCounts.hearts}</ToolBadge>
              <ToolBadge>♦ {suitCounts.diamonds}</ToolBadge>
              <ToolBadge>♣ {suitCounts.clubs}</ToolBadge>
              {includeJokers && <ToolBadge>★ {suitCounts.joker}</ToolBadge>}
            </div>
          </div>
        )}

        {/* Centered Virtual Card Table */}
        <div className="flex w-full flex-col items-center py-2 lg:my-auto">
          <div
            onClick={hand.length === 0 && shoe.length > 0 ? () => deal(1) : undefined}
            className={cn(
              'flex w-full max-w-3xl flex-col items-center justify-center rounded-[var(--pt-radius-card)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-5 py-6',
              'min-h-[clamp(190px,calc(100svh-30rem),270px)]',
              hand.length === 0 && shoe.length > 0 && 'cursor-pointer hover:border-[var(--pt-border-strong)]',
            )}
          >
            {hand.length > 0 ? (
              <div className="flex flex-wrap items-center justify-center gap-3">
                {hand.map((card, idx) => (
                  <CardVisual key={card.id} card={card} highlight={idx === hand.length - 1} />
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2.5 py-6 text-center">
                <Spade className="h-12 w-12 text-[var(--pt-accent)] opacity-75" />
                <p className="max-w-sm text-sm text-[var(--pt-ink-soft)]">
                  {shoe.length === 0 ? copy.shoeEmpty : copy.emptyTable}
                </p>
              </div>
            )}
          </div>

          <div className="mt-2.5 flex min-h-[20px] items-center justify-center text-center">
            {shoe.length === 0 && (
              <p className="text-xs font-medium text-[var(--pt-danger)]">{copy.shoeEmpty}</p>
            )}
          </div>

          {/* Primary Draw Action + Quick Deal Hand Pills */}
          <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2.5">
            {shoe.length > 0 ? (
              <ToolButton
                variant="primary"
                onClick={() => deal(1)}
                className="min-w-[160px]"
              >
                <Spade className="h-4 w-4" />
                <span>{copy.drawOne}</span>
              </ToolButton>
            ) : (
              <ToolButton
                variant="primary"
                onClick={() => rebuildShoe(deckCount, includeJokers)}
                className="min-w-[160px]"
              >
                <Shuffle className="h-4 w-4" />
                <span>{copy.reshuffle}</span>
              </ToolButton>
            )}
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
            {[2, 5, 7].map((n) => (
              <button
                key={n}
                type="button"
                disabled={shoe.length === 0}
                onClick={() => deal(n)}
                className="pt-mono cursor-pointer rounded-[var(--pt-radius-pill)] border border-[var(--pt-border-subtle)] bg-[var(--pt-surface)] px-3 py-1 text-xs font-semibold text-[var(--pt-ink-soft)] transition-all hover:border-[var(--pt-border-strong)] hover:text-[var(--pt-ink)] active:scale-95 disabled:opacity-45"
              >
                {copy.dealHand(n)}
              </button>
            ))}
          </div>
        </div>
      </ToolPanel>

      {/* Shortcut Hint (outside primary ToolPanel) */}
      <p className="px-1 text-center pt-mono text-xs text-[var(--pt-ink-muted)]">
        {copy.shortcutHint}
      </p>

      {/* Drawn Card Pile (shown once cards are dealt) */}
      {discarded.length > 0 && (
        <ToolPanel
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
