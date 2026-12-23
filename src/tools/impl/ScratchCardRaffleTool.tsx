import {
  Download,
  Eye,
  Plus,
  Shuffle,
  Sparkles,
  Ticket,
  Trash2,
  Volume2,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type PrizeTone = 'grand' | 'rare' | 'standard' | 'blank'
type FoilTheme = 'gold' | 'silver' | 'rose' | 'obsidian'
type PresetKey = 'classroom' | 'giveaway' | 'lunch' | 'party'

interface PrizeTier {
  id: string
  label: string
  emoji: string
  count: number
  tone: PrizeTone
}

interface ScratchCardItem {
  cardIndex: number
  tierId: string
  label: string
  emoji: string
  tone: PrizeTone
  revealed: boolean
  revealedAt?: string
}

interface CopyBundle {
  presetsTitle: string
  presetsEyebrow: string
  presets: Record<PresetKey, string>
  boardTitle: string
  boardEyebrow: string
  reshuffleBtn: string
  revealAllBtn: string
  foilLabel: string
  foilNames: Record<FoilTheme, string>
  brushLabel: string
  soundLabel: string
  scratchPrompt: string
  quickReveal: string
  statTotal: string
  statRevealed: string
  statRemaining: string
  statGrandLeft: string
  inventoryTitle: string
  inventoryEyebrow: string
  configTitle: string
  configEyebrow: string
  addPrizeBtn: string
  colEmoji: string
  colLabel: string
  colCount: string
  colTone: string
  tones: Record<PrizeTone, string>
  logTitle: string
  logEyebrow: string
  logEmpty: string
  exportCsv: string
  copyMd: string
  maxCardsHint: string
}

const COPY: Record<LocaleId, CopyBundle> = {
  en: {
    presetsTitle: 'Quick Board Presets',
    presetsEyebrow: 'INSTANT SCRATCH-OFF SCENARIOS',
    presets: {
      classroom: 'Classroom Rewards',
      giveaway: 'Stream Giveaway',
      lunch: 'Team Lunch Mystery',
      party: 'Party Icebreaker',
    },
    boardTitle: 'Interactive Scratch-Off Board',
    boardEyebrow: 'DRAG TO SCRATCH FOIL · AUTO-REVEALS AT 50% CLEARED',
    reshuffleBtn: 'Reshuffle & Recoat',
    revealAllBtn: 'Reveal All',
    foilLabel: 'Foil Coating',
    foilNames: {
      gold: 'Gold Foil',
      silver: 'Silver Metallic',
      rose: 'Rose Holographic',
      obsidian: 'Obsidian Matte',
    },
    brushLabel: 'Brush Size',
    soundLabel: 'Reveal Chime',
    scratchPrompt: 'SCRATCH HERE',
    quickReveal: 'Reveal',
    statTotal: 'Total Cards',
    statRevealed: 'Revealed',
    statRemaining: 'Unscratched',
    statGrandLeft: 'Grand Prizes Left',
    inventoryTitle: 'Live Prize Inventory',
    inventoryEyebrow: 'REMAINING VS. REVEALED POOL',
    configTitle: 'Prize Pool Configuration',
    configEyebrow: 'CUSTOMIZE TIERS, COUNTS & RARITY (UP TO 36 CARDS)',
    addPrizeBtn: 'Add Prize Tier',
    colEmoji: 'Icon',
    colLabel: 'Prize Name',
    colCount: 'Qty',
    colTone: 'Tier',
    tones: {
      grand: 'Grand',
      rare: 'Rare',
      standard: 'Standard',
      blank: 'Neutral / Try Again',
    },
    logTitle: 'Reveal History Log',
    logEyebrow: 'ORDERED AUDIT TRAIL',
    logEmpty: 'Scratch any foil card above to start recording reveals.',
    exportCsv: 'Export CSV',
    copyMd: 'Copy Markdown',
    maxCardsHint: 'Board supports 2 to 36 cards automatically based on total prize count.',
  },
  'zh-CN': {
    presetsTitle: '快速主题预设',
    presetsEyebrow: '一键载入常见刮刮乐场景',
    presets: {
      classroom: '课堂积分奖励',
      giveaway: '直播粉丝抽奖',
      lunch: '今天吃什么盲盒',
      party: '聚会破冰挑战',
    },
    boardTitle: '交互式金属涂层刮刮乐面板',
    boardEyebrow: '按住鼠标或手指涂抹刮开 · 刮开超 50% 自动全显',
    reshuffleBtn: '重新洗牌并覆膜',
    revealAllBtn: '一键全部刮开',
    foilLabel: '刮奖涂层质感',
    foilNames: {
      gold: '流沙金箔',
      silver: '拉丝银漆',
      rose: '玫红镭射',
      obsidian: '哑光黑曜石',
    },
    brushLabel: '刮片粗细',
    soundLabel: '中奖提示音',
    scratchPrompt: '按住此处刮开',
    quickReveal: '直接翻开',
    statTotal: '卡片总数',
    statRevealed: '已刮开',
    statRemaining: '剩余未刮',
    statGrandLeft: '剩余大奖',
    inventoryTitle: '奖池实时余量',
    inventoryEyebrow: '各奖项剩余与已开出统计',
    configTitle: '自定义奖池配置',
    configEyebrow: '自由增删奖项、数量与稀有度（最多 36 张）',
    addPrizeBtn: '新增奖项',
    colEmoji: '图标',
    colLabel: '奖项名称',
    colCount: '张数',
    colTone: '等级',
    tones: {
      grand: '特等奖',
      rare: '稀有奖',
      standard: '普通奖',
      blank: '鼓励/谢谢参与',
    },
    logTitle: '开奖顺序记录',
    logEyebrow: '可用于活动公示与留档',
    logEmpty: '刮开上方任意一张涂层卡后，开奖记录会实时出现在这里。',
    exportCsv: '导出 CSV',
    copyMd: '复制 Markdown',
    maxCardsHint: '总卡片数根据各奖项张数自动汇总（支持 2–36 张）。',
  },
  ja: {
    presetsTitle: 'クイックプリセット',
    presetsEyebrow: '用途別スクラッチ抽選ボード',
    presets: {
      classroom: '教室のごほうび',
      giveaway: '配信リスナー抽選',
      lunch: 'ランチおみくじ',
      party: 'パーティーお題',
    },
    boardTitle: 'インタラクティブ・スクラッチ抽選ボード',
    boardEyebrow: 'ドラッグ／なぞって削る · 50% 以上削ると自動オープン',
    reshuffleBtn: 'シャッフル＆再コート',
    revealAllBtn: 'すべて開く',
    foilLabel: 'スクラッチ銀箔',
    foilNames: {
      gold: 'ゴールド箔',
      silver: 'シルバーメタリック',
      rose: 'ローズホログラム',
      obsidian: 'マットブラック',
    },
    brushLabel: 'コインサイズ',
    soundLabel: '効果音',
    scratchPrompt: 'ここを削る',
    quickReveal: '開く',
    statTotal: '総カード数',
    statRevealed: '開封済み',
    statRemaining: '残り枚数',
    statGrandLeft: '特賞の残り',
    inventoryTitle: '賞品在庫カウンター',
    inventoryEyebrow: '残り本数と開封状況',
    configTitle: '賞品プール設定',
    configEyebrow: '賞品・本数・レア度を自由に編集（最大 36 枚）',
    addPrizeBtn: '賞品を追加',
    colEmoji: '絵文字',
    colLabel: '賞品名',
    colCount: '枚数',
    colTone: 'ランク',
    tones: {
      grand: '特賞',
      rare: 'レア賞',
      standard: '通常賞',
      blank: 'ハズレ・参加賞',
    },
    logTitle: '開封ログ',
    logEyebrow: '抽選履歴の記録',
    logEmpty: '上のカードを削ると、ここに開封順の履歴が記録されます。',
    exportCsv: 'CSV 書出し',
    copyMd: 'Markdown コピー',
    maxCardsHint: '合計枚数に応じて 2〜36 枚のスクラッチカードを自動配置します。',
  },
}

const PRESET_DATA: Record<LocaleId, Record<PresetKey, PrizeTier[]>> = {
  en: {
    classroom: [
      { id: 'c1', emoji: '🏆', label: 'Homework Pass', count: 1, tone: 'grand' },
      { id: 'c2', emoji: '⭐', label: '+5 Bonus Points', count: 2, tone: 'rare' },
      { id: 'c3', emoji: '🎵', label: 'Pick Class Music', count: 3, tone: 'standard' },
      { id: 'c4', emoji: '✨', label: 'Gold Star Sticker', count: 6, tone: 'blank' },
    ],
    giveaway: [
      { id: 'g1', emoji: '👑', label: 'Grand Mystery Box', count: 1, tone: 'grand' },
      { id: 'g2', emoji: '🎧', label: 'Limited Merch Tee', count: 2, tone: 'rare' },
      { id: 'g3', emoji: '☕', label: 'Coffee Gift Card', count: 3, tone: 'standard' },
      { id: 'g4', emoji: '💌', label: 'Thank You Shoutout', count: 6, tone: 'blank' },
    ],
    lunch: [
      { id: 'l1', emoji: '🍣', label: 'Omakase Sushi', count: 1, tone: 'grand' },
      { id: 'l2', emoji: '🍜', label: 'Tonkotsu Ramen', count: 2, tone: 'rare' },
      { id: 'l3', emoji: '🌮', label: 'Street Tacos', count: 2, tone: 'standard' },
      { id: 'l4', emoji: '🍕', label: 'Wood-Fired Pizza', count: 2, tone: 'standard' },
      { id: 'l5', emoji: '🥗', label: 'Healthy Grain Bowl', count: 2, tone: 'blank' },
    ],
    party: [
      { id: 'p1', emoji: '🛡️', label: 'Wildcard Immunity', count: 1, tone: 'grand' },
      { id: 'p2', emoji: '🎤', label: 'Sing a 10s Chorus', count: 2, tone: 'rare' },
      { id: 'p3', emoji: '🕺', label: 'Freestyle Dance', count: 3, tone: 'standard' },
      { id: 'p4', emoji: '😄', label: 'Share a Fun Fact', count: 6, tone: 'blank' },
    ],
  },
  'zh-CN': {
    classroom: [
      { id: 'c1', emoji: '🏆', label: '免作业金牌一次', count: 1, tone: 'grand' },
      { id: 'c2', emoji: '⭐', label: '平时分 +5 分', count: 2, tone: 'rare' },
      { id: 'c3', emoji: '🎵', label: '课间点歌权', count: 3, tone: 'standard' },
      { id: 'c4', emoji: '✨', label: '表扬贴纸一枚', count: 6, tone: 'blank' },
    ],
    giveaway: [
      { id: 'g1', emoji: '👑', label: '终极豪华大礼包', count: 1, tone: 'grand' },
      { id: 'g2', emoji: '🎧', label: '限定周边礼盒', count: 2, tone: 'rare' },
      { id: 'g3', emoji: '☕', label: '咖啡电子券', count: 3, tone: 'standard' },
      { id: 'g4', emoji: '💌', label: '感谢参与 · 好运加倍', count: 6, tone: 'blank' },
    ],
    lunch: [
      { id: 'l1', emoji: '🍣', label: '老板请客吃日料', count: 1, tone: 'grand' },
      { id: 'l2', emoji: '🍜', label: '地道豚骨拉面', count: 2, tone: 'rare' },
      { id: 'l3', emoji: '🍲', label: '麻辣香锅 / 冒菜', count: 2, tone: 'standard' },
      { id: 'l4', emoji: '🍕', label: '手工披萨意面', count: 2, tone: 'standard' },
      { id: 'l5', emoji: '🥗', label: '轻食能量沙拉', count: 2, tone: 'blank' },
    ],
    party: [
      { id: 'p1', emoji: '🛡️', label: '免罚王牌卡', count: 1, tone: 'grand' },
      { id: 'p2', emoji: '🎤', label: '清唱一段副歌', count: 2, tone: 'rare' },
      { id: 'p3', emoji: '🗣️', label: '真心话一题', count: 3, tone: 'standard' },
      { id: 'p4', emoji: '😄', label: '夸夸右边的人', count: 6, tone: 'blank' },
    ],
  },
  ja: {
    classroom: [
      { id: 'c1', emoji: '🏆', label: '宿題フリーパス', count: 1, tone: 'grand' },
      { id: 'c2', emoji: '⭐', label: 'ボーナス +5 点', count: 2, tone: 'rare' },
      { id: 'c3', emoji: '🎵', label: 'BGM リクエスト権', count: 3, tone: 'standard' },
      { id: 'c4', emoji: '✨', label: 'ごほうびシール', count: 6, tone: 'blank' },
    ],
    giveaway: [
      { id: 'g1', emoji: '👑', label: '特賞ミステリーBOX', count: 1, tone: 'grand' },
      { id: 'g2', emoji: '🎧', label: '限定グッズセット', count: 2, tone: 'rare' },
      { id: 'g3', emoji: '☕', label: 'コーヒーギフト券', count: 3, tone: 'standard' },
      { id: 'g4', emoji: '💌', label: '参加賞・ありがとう', count: 6, tone: 'blank' },
    ],
    lunch: [
      { id: 'l1', emoji: '🍣', label: 'ちょっと贅沢お寿司', count: 1, tone: 'grand' },
      { id: 'l2', emoji: '🍜', label: '濃厚ラーメン', count: 2, tone: 'rare' },
      { id: 'l3', emoji: '🍛', label: 'スパイスカレー', count: 2, tone: 'standard' },
      { id: 'l4', emoji: '🍕', label: '焼きたてピザ', count: 2, tone: 'standard' },
      { id: 'l5', emoji: '🥗', label: 'ヘルシーサラダボウル', count: 2, tone: 'blank' },
    ],
    party: [
      { id: 'p1', emoji: '🛡️', label: '無敵スキップカード', count: 1, tone: 'grand' },
      { id: 'p2', emoji: '🎤', label: 'サビを10秒アカペラ', count: 2, tone: 'rare' },
      { id: 'p3', emoji: '🗣️', label: '最近のプチ秘密を話す', count: 3, tone: 'standard' },
      { id: 'p4', emoji: '😄', label: '右隣の人を褒める', count: 6, tone: 'blank' },
    ],
  },
}

const FOIL_PALETTES: Record<FoilTheme, [string, string, string, string]> = {
  gold: ['#b8892b', '#f4d378', '#c89b3c', '#3c2a08'],
  silver: ['#88919c', '#dce2e8', '#98a1ac', '#252a30'],
  rose: ['#b53263', '#f58bb4', '#8e4cd4', '#ffffff'],
  obsidian: ['#1c1d22', '#383a44', '#23242b', '#d4d4dc'],
}

function cryptoShuffle<T>(arr: T[]): T[] {
  const copy = [...arr]
  for (let i = copy.length - 1; i > 0; i--) {
    const rand = new Uint32Array(1)
    crypto.getRandomValues(rand)
    const j = rand[0] % (i + 1)
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

function playRevealChime(tone: PrizeTone) {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    const ctx = new Ctx()
    const notes =
      tone === 'grand'
        ? [523.25, 659.25, 783.99, 1046.5]
        : tone === 'rare'
          ? [440, 554.37, 659.25]
          : tone === 'standard'
            ? [392, 523.25]
            : [330, 293.66]

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = tone === 'grand' ? 'triangle' : 'sine'
      osc.frequency.value = freq
      const start = ctx.currentTime + idx * 0.065
      gain.gain.setValueAtTime(0.001, start)
      gain.gain.exponentialRampToValueAtTime(0.12, start + 0.015)
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.28)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(start)
      osc.stop(start + 0.3)
    })
    setTimeout(() => void ctx.close(), 700)
  } catch {
    // ignore audio block
  }
}

function buildDeck(tiers: PrizeTier[]): ScratchCardItem[] {
  const flat: Omit<ScratchCardItem, 'cardIndex'>[] = []
  for (const t of tiers) {
    const safeCount = Math.max(0, Math.min(36, Math.floor(t.count)))
    for (let i = 0; i < safeCount; i++) {
      if (flat.length >= 36) break
      flat.push({
        tierId: t.id,
        label: t.label || 'Prize',
        emoji: t.emoji || '🎁',
        tone: t.tone,
        revealed: false,
      })
    }
  }
  const shuffled = cryptoShuffle(flat)
  return shuffled.map((item, idx) => ({ ...item, cardIndex: idx + 1 }))
}

interface ScratchCardTileProps {
  card: ScratchCardItem
  foil: FoilTheme
  brushRadius: number
  boardEpoch: number
  promptText: string
  quickRevealLabel: string
  toneLabel: string
  onReveal: (cardIndex: number) => void
}

function ScratchCardTile({
  card,
  foil,
  brushRadius,
  boardEpoch,
  promptText,
  quickRevealLabel,
  toneLabel,
  onReveal,
}: ScratchCardTileProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const drawingRef = useRef(false)
  const lastPtRef = useRef<{ x: number; y: number } | null>(null)
  const strokeTicksRef = useRef(0)

  const paintFoil = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const w = 260
    const h = 148
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) return

    ctx.globalCompositeOperation = 'source-over'
    const [c1, c2, c3, ink] = FOIL_PALETTES[foil]
    const grad = ctx.createLinearGradient(0, 0, w, h)
    grad.addColorStop(0, c1)
    grad.addColorStop(0.45, c2)
    grad.addColorStop(0.7, c3)
    grad.addColorStop(1, c1)
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, w, h)

    // Subtle metallic sheen stripes
    ctx.strokeStyle = 'rgba(255,255,255,0.18)'
    ctx.lineWidth = 2
    for (let x = -h; x < w + h; x += 14) {
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x + h, h)
      ctx.stroke()
    }

    // Card number & prompt stamp
    ctx.fillStyle = ink
    ctx.globalAlpha = 0.82
    ctx.font = 'bold 12px ui-monospace, SFMono-Regular, Menlo, monospace'
    ctx.textAlign = 'left'
    ctx.fillText(`#${String(card.cardIndex).padStart(2, '0')}`, 14, 24)

    ctx.textAlign = 'center'
    ctx.font = 'bold 13px system-ui, -apple-system, sans-serif'
    ctx.fillText(promptText, w / 2, h / 2 + 4)
    ctx.globalAlpha = 1
  }, [card.cardIndex, foil, promptText])

  useEffect(() => {
    if (!card.revealed) {
      strokeTicksRef.current = 0
      paintFoil()
    }
  }, [boardEpoch, card.revealed, paintFoil])

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!
    const rect = canvas.getBoundingClientRect()
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    }
  }

  const checkCleared = () => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) return
    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height)
    let cleared = 0
    let total = 0
    // Sample every 16th pixel for instant performance
    for (let i = 3; i < data.length; i += 64) {
      total++
      if (data[i] < 40) cleared++
    }
    if (total > 0 && cleared / total >= 0.48) {
      onReveal(card.cardIndex)
    }
  }

  const scratchTo = (pt: { x: number; y: number }) => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) return

    ctx.globalCompositeOperation = 'destination-out'
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.lineWidth = brushRadius * 2

    ctx.beginPath()
    if (lastPtRef.current) {
      ctx.moveTo(lastPtRef.current.x, lastPtRef.current.y)
      ctx.lineTo(pt.x, pt.y)
      ctx.stroke()
    } else {
      ctx.arc(pt.x, pt.y, brushRadius, 0, Math.PI * 2)
      ctx.fill()
    }
    lastPtRef.current = pt

    strokeTicksRef.current++
    if (strokeTicksRef.current % 6 === 0) {
      checkCleared()
    }
  }

  const badgeTone =
    card.tone === 'grand'
      ? 'accent'
      : card.tone === 'rare'
        ? 'accent2'
        : card.tone === 'standard'
          ? 'success'
          : 'neutral'

  const bgAccent =
    card.tone === 'grand'
      ? 'border-[var(--pt-accent)] bg-[var(--pt-surface-elevated)]'
      : card.tone === 'rare'
        ? 'border-[var(--pt-accent-2)] bg-[var(--pt-surface-elevated)]'
        : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)]'

  return (
    <div
      className={`relative h-[148px] overflow-hidden rounded-[var(--pt-radius-card)] border-2 transition-transform ${bgAccent} ${
        card.revealed && card.tone === 'grand' ? 'ring-2 ring-[var(--pt-accent)]' : ''
      }`}
    >
      {/* Underlying Prize Content */}
      <div className="flex h-full flex-col items-center justify-center p-3 text-center select-none">
        <div className="mb-1 flex items-center gap-1.5">
          <span className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
            #{String(card.cardIndex).padStart(2, '0')}
          </span>
          <ToolBadge tone={badgeTone}>{toneLabel}</ToolBadge>
        </div>
        <div className="text-3xl leading-none">{card.emoji}</div>
        <div className="mt-1.5 line-clamp-2 text-sm font-bold text-[var(--pt-ink)]">
          {card.label}
        </div>
      </div>

      {/* Scratchable Metallic Foil Overlay */}
      {!card.revealed && (
        <>
          <canvas
            ref={canvasRef}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId)
              drawingRef.current = true
              lastPtRef.current = null
              scratchTo(getCanvasPoint(e))
            }}
            onPointerMove={(e) => {
              if (!drawingRef.current) return
              scratchTo(getCanvasPoint(e))
            }}
            onPointerUp={() => {
              if (!drawingRef.current) return
              drawingRef.current = false
              lastPtRef.current = null
              checkCleared()
            }}
            onPointerCancel={() => {
              drawingRef.current = false
              lastPtRef.current = null
            }}
            className="absolute inset-0 h-full w-full cursor-crosshair touch-none"
          />
          <button
            type="button"
            onClick={() => onReveal(card.cardIndex)}
            title={quickRevealLabel}
            className="absolute right-2 bottom-2 z-10 rounded-full bg-black/45 px-2 py-0.5 text-[0.75rem] font-semibold text-white backdrop-blur-xs hover:bg-black/70"
          >
            {quickRevealLabel}
          </button>
        </>
      )}
    </div>
  )
}

export function ScratchCardRaffleTool() {
  const copy = useLocalizedCopy(COPY)
  const [presetLocaleSeed, setPresetLocaleSeed] = useState<LocaleId>('en')
  const [tiers, setTiers] = useState<PrizeTier[]>(() => PRESET_DATA.en.giveaway)
  const [deck, setDeck] = useState<ScratchCardItem[]>(() => buildDeck(PRESET_DATA.en.giveaway))
  const [boardEpoch, setBoardEpoch] = useState(1)
  const [foil, setFoil] = useState<FoilTheme>('gold')
  const [brushRadius, setBrushRadius] = useState<number>(22)
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true)
  const [revealOrder, setRevealOrder] = useState<ScratchCardItem[]>([])
  const deckRef = useRef<ScratchCardItem[]>(deck)

  useEffect(() => {
    deckRef.current = deck
  }, [deck])

  // Sync initial default preset language smoothly if untouched
  const activeLocale: LocaleId =
    copy === COPY['zh-CN'] ? 'zh-CN' : copy === COPY.ja ? 'ja' : 'en'
  useEffect(() => {
    if (revealOrder.length === 0 && boardEpoch === 1 && presetLocaleSeed !== activeLocale) {
      const next = PRESET_DATA[activeLocale].giveaway
      const nextDeck = buildDeck(next)
      deckRef.current = nextDeck
      setTiers(next)
      setDeck(nextDeck)
      setPresetLocaleSeed(activeLocale)
    }
  }, [activeLocale, boardEpoch, presetLocaleSeed, revealOrder.length])

  const reshuffleWithTiers = useCallback((nextTiers: PrizeTier[]) => {
    const nextDeck = buildDeck(nextTiers)
    deckRef.current = nextDeck
    setDeck(nextDeck)
    setRevealOrder([])
    setBoardEpoch((e) => e + 1)
  }, [])

  const applyPreset = (key: PresetKey) => {
    const next = PRESET_DATA[activeLocale][key].map((item) => ({ ...item }))
    setTiers(next)
    reshuffleWithTiers(next)
  }

  const handleRevealCard = useCallback(
    (cardIndex: number) => {
      const target = deckRef.current.find((c) => c.cardIndex === cardIndex)
      if (!target || target.revealed) return
      const nowStr = new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
      const updatedItem: ScratchCardItem = { ...target, revealed: true, revealedAt: nowStr }
      deckRef.current = deckRef.current.map((c) =>
        c.cardIndex === cardIndex ? updatedItem : c,
      )
      if (soundEnabled) playRevealChime(target.tone)
      setDeck((prev) =>
        prev.map((c) => (c.cardIndex === cardIndex && !c.revealed ? updatedItem : c)),
      )
      setRevealOrder((log) =>
        log.some((entry) => entry.cardIndex === cardIndex) ? log : [...log, updatedItem],
      )
    },
    [soundEnabled],
  )

  const handleRevealAll = () => {
    const nowStr = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
    const newlyRevealed = deckRef.current
      .filter((c) => !c.revealed)
      .map((c) => ({ ...c, revealed: true, revealedAt: nowStr }))
    if (newlyRevealed.length === 0) return
    deckRef.current = deckRef.current.map((c) =>
      c.revealed ? c : { ...c, revealed: true, revealedAt: nowStr },
    )
    if (soundEnabled) playRevealChime('rare')
    setDeck((prev) => prev.map((c) => (c.revealed ? c : { ...c, revealed: true, revealedAt: nowStr })))
    setRevealOrder((log) => {
      const seen = new Set(log.map((item) => item.cardIndex))
      const additions = newlyRevealed.filter((item) => !seen.has(item.cardIndex))
      return additions.length > 0 ? [...log, ...additions] : log
    })
  }

  const updateTier = (id: string, patch: Partial<PrizeTier>) => {
    const next = tiers.map((t) => (t.id === id ? { ...t, ...patch } : t))
    setTiers(next)
    reshuffleWithTiers(next)
  }

  const addTier = () => {
    const next: PrizeTier[] = [
      ...tiers,
      {
        id: `t-${Date.now()}`,
        emoji: '🎁',
        label: activeLocale === 'zh-CN' ? '新奖项' : activeLocale === 'ja' ? '新しい賞品' : 'New Prize',
        count: 2,
        tone: 'standard',
      },
    ]
    setTiers(next)
    reshuffleWithTiers(next)
  }

  const removeTier = (id: string) => {
    if (tiers.length <= 1) return
    const next = tiers.filter((t) => t.id !== id)
    setTiers(next)
    reshuffleWithTiers(next)
  }

  const stats = useMemo(() => {
    const total = deck.length
    const revealed = deck.filter((c) => c.revealed).length
    const grandLeft = deck.filter((c) => c.tone === 'grand' && !c.revealed).length
    return { total, revealed, remaining: total - revealed, grandLeft }
  }, [deck])

  const inventory = useMemo(() => {
    return tiers.map((t) => {
      const matching = deck.filter((c) => c.tierId === t.id)
      const left = matching.filter((c) => !c.revealed).length
      return { ...t, total: matching.length, left }
    })
  }, [deck, tiers])

  const markdownLog = useMemo(() => {
    if (revealOrder.length === 0) return ''
    const header = '| # | Card | Prize | Tier | Time |\n| :---: | :---: | :--- | :--- | :---: |'
    const rows = revealOrder.map(
      (item, idx) =>
        `| ${idx + 1} | #${String(item.cardIndex).padStart(2, '0')} | ${item.emoji} ${item.label} | ${copy.tones[item.tone]} | ${item.revealedAt ?? ''} |`,
    )
    return [header, ...rows].join('\n')
  }, [revealOrder, copy.tones])

  const exportCsv = () => {
    if (revealOrder.length === 0) return
    const lines = [
      'Order,Card,Emoji,Prize,Tier,Time',
      ...revealOrder.map(
        (item, idx) =>
          `${idx + 1},#${item.cardIndex},"${item.emoji}","${item.label.replace(/"/g, '""')}","${copy.tones[item.tone]}","${item.revealedAt ?? ''}"`,
      ),
    ]
    const blob = new Blob([`\uFEFF${lines.join('\n')}`], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'scratch-card-results.csv'
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1500)
  }

  return (
    <div className="space-y-4">
      {/* Presets & Summary Stats */}
      <ToolPanel title={copy.presetsTitle} eyebrow={copy.presetsEyebrow}>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(copy.presets) as PresetKey[]).map((key) => (
            <ToolButton key={key} variant="secondary" size="sm" onClick={() => applyPreset(key)}>
              <Sparkles className="h-3.5 w-3.5" />
              {copy.presets[key]}
            </ToolButton>
          ))}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <StatTile label={copy.statTotal} value={stats.total} />
          <StatTile label={copy.statRevealed} value={stats.revealed} />
          <StatTile label={copy.statRemaining} value={stats.remaining} />
          <StatTile label={copy.statGrandLeft} value={stats.grandLeft} />
        </div>
      </ToolPanel>

      {/* Main Interactive Scratch-Off Board */}
      <ToolPanel
        title={copy.boardTitle}
        eyebrow={copy.boardEyebrow}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ToolButton variant="secondary" size="sm" onClick={() => reshuffleWithTiers(tiers)}>
              <Shuffle className="h-3.5 w-3.5" />
              {copy.reshuffleBtn}
            </ToolButton>
            <ToolButton
              variant="primary"
              size="sm"
              onClick={handleRevealAll}
              disabled={stats.remaining === 0}
            >
              <Eye className="h-3.5 w-3.5" />
              {copy.revealAllBtn}
            </ToolButton>
          </div>
        }
      >
        <div className="mb-4 flex flex-wrap items-end gap-4">
          <ToolField label={copy.foilLabel} className="min-w-[160px]">
            <ToolSelect value={foil} onChange={(e) => setFoil(e.target.value as FoilTheme)}>
              {(Object.keys(copy.foilNames) as FoilTheme[]).map((k) => (
                <option key={k} value={k}>
                  {copy.foilNames[k]}
                </option>
              ))}
            </ToolSelect>
          </ToolField>

          <ToolField label={copy.brushLabel} hint={`${brushRadius}px`} className="min-w-[150px]">
            <input
              type="range"
              min={12}
              max={36}
              step={2}
              value={brushRadius}
              onChange={(e) => setBrushRadius(Number(e.target.value))}
              className="mt-2 w-full accent-[var(--pt-accent)]"
            />
          </ToolField>

          <div className="pb-1.5">
            <ToolToggle checked={soundEnabled} onChange={setSoundEnabled} label={copy.soundLabel} />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {deck.map((card) => (
            <ScratchCardTile
              key={`${boardEpoch}-${card.cardIndex}`}
              card={card}
              foil={foil}
              brushRadius={brushRadius}
              boardEpoch={boardEpoch}
              promptText={copy.scratchPrompt}
              quickRevealLabel={copy.quickReveal}
              toneLabel={copy.tones[card.tone]}
              onReveal={handleRevealCard}
            />
          ))}
        </div>
      </ToolPanel>

      {/* Live Inventory */}
      <ToolPanel title={copy.inventoryTitle} eyebrow={copy.inventoryEyebrow}>
        <div className="flex flex-wrap gap-2">
          {inventory.map((item) => (
            <div
              key={item.id}
              className="flex items-center gap-2 rounded-[var(--pt-radius-pill)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-1.5 text-xs"
            >
              <span>{item.emoji}</span>
              <span className="font-semibold text-[var(--pt-ink)]">{item.label}</span>
              <ToolBadge tone={item.left === 0 ? 'neutral' : item.tone === 'grand' ? 'accent' : 'accent2'}>
                {item.left}/{item.total}
              </ToolBadge>
            </div>
          ))}
        </div>
      </ToolPanel>

      {/* Prize Pool Configuration */}
      <ToolPanel
        title={copy.configTitle}
        eyebrow={copy.configEyebrow}
        actions={
          <ToolButton variant="secondary" size="sm" onClick={addTier}>
            <Plus className="h-3.5 w-3.5" />
            {copy.addPrizeBtn}
          </ToolButton>
        }
      >
        <p className="mb-3 text-xs text-[var(--pt-ink-muted)]">{copy.maxCardsHint}</p>
        <div className="space-y-2">
          {tiers.map((tier) => (
            <div
              key={tier.id}
              className="grid grid-cols-12 items-center gap-2 rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-2"
            >
              <div className="col-span-2 sm:col-span-1">
                <ToolInput
                  value={tier.emoji}
                  onChange={(e) => updateTier(tier.id, { emoji: e.target.value.slice(0, 4) })}
                  aria-label={copy.colEmoji}
                  className="w-full text-center"
                />
              </div>
              <div className="col-span-10 sm:col-span-5">
                <ToolInput
                  value={tier.label}
                  onChange={(e) => updateTier(tier.id, { label: e.target.value })}
                  aria-label={copy.colLabel}
                  className="w-full"
                />
              </div>
              <div className="col-span-4 sm:col-span-2">
                <ToolInput
                  type="number"
                  min={0}
                  max={24}
                  value={tier.count}
                  onChange={(e) => updateTier(tier.id, { count: Math.max(0, Math.min(24, Number(e.target.value) || 0)) })}
                  aria-label={copy.colCount}
                  className="w-full pt-mono"
                />
              </div>
              <div className="col-span-6 sm:col-span-3">
                <ToolSelect
                  value={tier.tone}
                  onChange={(e) => updateTier(tier.id, { tone: e.target.value as PrizeTone })}
                  aria-label={copy.colTone}
                  className="w-full"
                >
                  {(Object.keys(copy.tones) as PrizeTone[]).map((tk) => (
                    <option key={tk} value={tk}>
                      {copy.tones[tk]}
                    </option>
                  ))}
                </ToolSelect>
              </div>
              <div className="col-span-2 flex justify-end sm:col-span-1">
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => removeTier(tier.id)}
                  disabled={tiers.length <= 1}
                  aria-label="Delete"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </ToolButton>
              </div>
            </div>
          ))}
        </div>
      </ToolPanel>

      {/* Reveal Audit Log */}
      <ToolPanel
        title={copy.logTitle}
        eyebrow={copy.logEyebrow}
        actions={
          <div className="flex items-center gap-2">
            <CopyButton value={markdownLog} label={copy.copyMd} />
            <ToolButton
              variant="secondary"
              size="sm"
              onClick={exportCsv}
              disabled={revealOrder.length === 0}
            >
              <Download className="h-3.5 w-3.5" />
              {copy.exportCsv}
            </ToolButton>
          </div>
        }
      >
        {revealOrder.length === 0 ? (
          <div className="flex items-center gap-2 py-4 text-xs text-[var(--pt-ink-muted)]">
            <Ticket className="h-4 w-4" />
            <span>{copy.logEmpty}</span>
            {soundEnabled && <Volume2 className="ml-auto h-3.5 w-3.5 opacity-60" />}
          </div>
        ) : (
          <div className="max-h-60 overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--pt-border)] text-[var(--pt-ink-muted)]">
                  <th className="py-1.5 pr-2 pt-mono">#</th>
                  <th className="py-1.5 pr-2">Card</th>
                  <th className="py-1.5 pr-2">{copy.colLabel}</th>
                  <th className="py-1.5 pr-2">{copy.colTone}</th>
                  <th className="py-1.5 text-right pt-mono">Time</th>
                </tr>
              </thead>
              <tbody>
                {[...revealOrder].reverse().map((item, revIdx) => {
                  const seq = revealOrder.length - revIdx
                  return (
                    <tr
                      key={`${item.cardIndex}-${seq}`}
                      className="border-b border-[var(--pt-border-subtle)]"
                    >
                      <td className="py-1.5 pr-2 pt-mono text-[var(--pt-ink-muted)]">{seq}</td>
                      <td className="py-1.5 pr-2 pt-mono font-semibold">
                        #{String(item.cardIndex).padStart(2, '0')}
                      </td>
                      <td className="py-1.5 pr-2 font-medium text-[var(--pt-ink)]">
                        {item.emoji} {item.label}
                      </td>
                      <td className="py-1.5 pr-2">
                        <ToolBadge
                          tone={
                            item.tone === 'grand'
                              ? 'accent'
                              : item.tone === 'rare'
                                ? 'accent2'
                                : 'neutral'
                          }
                        >
                          {copy.tones[item.tone]}
                        </ToolBadge>
                      </td>
                      <td className="py-1.5 text-right pt-mono text-[var(--pt-ink-muted)]">
                        {item.revealedAt}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </ToolPanel>
    </div>
  )
}
