import {
  Download,
  RotateCcw,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Users,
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
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { isTypingTarget } from '#/tools/time/timeFormat'

type PointerSkin = 'bottle' | 'compass' | 'arrow' | 'pen'
type DeckPreset = 'standup' | 'party' | 'retro' | 'lunch'

interface SeatItem {
  id: string
  label: string
  weight: number
}

interface SpinRecord {
  id: string
  round: number
  pickedLabel: string
  oppositeLabel?: string
  prompt?: string
  angleDeg: number
  timestamp: string
}

const SEAT_COLORS = [
  '#f5326f',
  '#8457ea',
  '#10a8cb',
  '#16a34a',
  '#ea580c',
  '#eab308',
  '#06b6d4',
  '#ec4899',
  '#6366f1',
  '#14b8a6',
  '#f97316',
  '#8b5cf6',
]

function secureRandomFloat(): number {
  const buf = new Uint32Array(1)
  crypto.getRandomValues(buf)
  return buf[0] / 4294967296
}

function parseSeats(raw: string): SeatItem[] {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
  return lines.slice(0, 16).map((line, idx) => {
    const match = line.match(/^(.*?)\s*\*\s*(\d+(?:\.\d+)?)$/)
    if (match) {
      return {
        id: `seat-${idx}`,
        label: match[1].trim() || `#${idx + 1}`,
        weight: Math.max(0.2, Math.min(20, Number(match[2]) || 1)),
      }
    }
    return { id: `seat-${idx}`, label: line, weight: 1 }
  })
}

function parsePrompts(raw: string): string[] {
  return raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
}

const PRESET_SEATS: Record<DeckPreset, Record<LocaleId, string>> = {
  standup: {
    en: 'Alex\nMaya\nKenji\nSofia\nLiam\nChloe\nNoah\nPriya',
    'zh-CN': '阿林\n小周\n思琪\n明远\n嘉豪\n可欣\n子轩\n雨桐',
    ja: '佐藤\n鈴木\n高橋\n田中\n伊藤\n渡辺\n山本\n中村',
  },
  party: {
    en: 'Seat 1 · North\nSeat 2 · NE\nSeat 3 · East\nSeat 4 · SE\nSeat 5 · South\nSeat 6 · SW\nSeat 7 · West\nSeat 8 · NW',
    'zh-CN': '1号位 · 正北\n2号位 · 东北\n3号位 · 正东\n4号位 · 东南\n5号位 · 正南\n6号位 · 西南\n7号位 · 正西\n8号位 · 西北',
    ja: '1番席・北\n2番席・北東\n3番席・東\n4番席・南東\n5番席・南\n6番席・南西\n7番席・西\n8番席・北西',
  },
  retro: {
    en: 'Frontend\nBackend\nDesign\nQA\nMobile\nDevOps',
    'zh-CN': '前端组\n后端组\n设计组\n测试组\n移动端\n运维组',
    ja: 'フロント\nバックエンド\nデザイン\nQA\nモバイル\nインフラ',
  },
  lunch: {
    en: 'Ramen * 2\nSushi\nTacos\nThai Curry\nBurgers\nPoke Bowl\nDim Sum * 2\nPizza',
    'zh-CN': '拉面 * 2\n火锅\n轻食沙拉\n粤式茶点 * 2\n烤肉\n川湘小炒\n泰式咖喱\n披萨意面',
    ja: 'ラーメン * 2\n寿司\nカレー\nハンバーガー\nパスタ\n定食\n中華 * 2\nうどん',
  },
}

const PRESET_PROMPTS: Record<DeckPreset, Record<LocaleId, string>> = {
  standup: {
    en: 'Share your #1 focus for today\nName one blocker or handoff needed\nGive a quick shout-out to a teammate\nDemo a 30-second progress update',
    'zh-CN': '分享今天最优先完成的 1 件事\n提出一个需要协作或解除阻塞的问题\n点名感谢一位近期帮到你的队友\n用 30 秒口头演示最新进展',
    ja: '今日の最優先タスクを1つ共有\nブロッカーや相談事項を1つ挙げる\n最近助けてくれた仲間に感謝を伝える\n30秒で最新進捗をアップデート',
  },
  party: {
    en: 'Truth: What is the funniest bug you ever shipped?\nDare: Explain your job using only 5 words\nTruth: What is your most underrated hobby?\nDare: Speak in movie-trailer voice for 15 seconds\nTruth: Which superpower would you pick for Mondays?',
    'zh-CN': '真心话：分享一次让你印象最深的乌龙瞬间\n大冒险：只用 5 个词形容你平时的工作\n真心话：你最近被严重低估的宝藏爱好是什么？\n大冒险：用播音腔念出下一轮抽签结果\n真心话：如果周一可以拥有一项超能力，你会选什么？',
    ja: 'トーク：最近一番笑ったハプニングは？\nチャレンジ：今の仕事を5単語だけで説明して\nトーク：意外とハマっている隠れた趣味は？\nチャレンジ：15秒だけ映画の予告編ナレーション風に話す\nトーク：月曜日だけ使える超能力を1つ選ぶなら？',
  },
  retro: {
    en: 'What went surprisingly smoothly this sprint?\nWhich recurring friction should we automate?\nWhat is one experiment to try next week?\nWhat surprised us most from user feedback?',
    'zh-CN': '本轮迭代中哪件事进展比预期更顺畅？\n哪个重复摩擦点最值得下周自动化？\n下一周期最想尝试的 1 个小实验是什么？\n用户反馈中最让我们意外的一点是什么？',
    ja: '今スプリントで予想以上にうまくいったことは？\n自動化すべき繰り返しの手間は？\n来週試してみたい小さな実験は？\nユーザー反応で最も意外だったことは？',
  },
  lunch: {
    en: 'Winner picks the exact spot & order time!\nTeam vote: dine-in or takeout?\nBonus: Winner chooses today’s drink / dessert',
    'zh-CN': '抽中者决定具体门店与出发时间！\n顺便决定：堂食还是外卖拼单？\n彩蛋：由抽中者挑选今天的饮品或甜点',
    ja: '当選者がお店と出発時間を決定！\n店内飲食かテイクアウトかも決めよう\nおまけ：今日のドリンク・デザートも決定権あり',
  },
}

const COPY: Record<
  LocaleId,
  {
    stageTitle: string
    spinBtn: string
    spinningBtn: string
    resetEliminated: string
    seatsBtn: string
    settingsBtn: string
    soundOn: string
    soundOff: string
    skinLabel: string
    skinBottle: string
    skinCompass: string
    skinArrow: string
    skinPen: string
    pairModeLabel: string
    noRepeatLabel: string
    promptDeckLabel: string
    selectedLabel: string
    oppositeLabel: string
    promptLabel: string
    clickToSpin: string
    presetStandup: string
    presetParty: string
    presetRetro: string
    presetLunch: string
    seatsLabel: string
    seatsHint: string
    promptsInputLabel: string
    shuffleSeats: string
    historyTitle: string
    clearHistory: string
    exportCsv: string
    spinsCount: (n: number) => string
    allEliminated: string
    needTwoSeats: string
  }
> = {
  en: {
    stageTitle: 'Interactive Circle Pointer Stage',
    spinBtn: 'Spin Bottle',
    spinningBtn: 'Spinning…',
    resetEliminated: 'Restore All Seats',
    seatsBtn: 'Edit Seats',
    settingsBtn: 'Pointer & Rules',
    soundOn: 'Sound On',
    soundOff: 'Muted',
    skinLabel: 'Pointer',
    skinBottle: 'Bottle',
    skinCompass: 'Compass',
    skinArrow: 'Arrow',
    skinPen: 'Pen',
    pairModeLabel: 'Opposite-Seat Pairing (Tip → Base)',
    noRepeatLabel: 'No-Repeat Elimination',
    promptDeckLabel: 'Draw Prompt Card',
    selectedLabel: 'Selected',
    oppositeLabel: 'Partner',
    promptLabel: 'Prompt',
    clickToSpin: 'Click the table center or press Space to spin',
    presetStandup: 'Standup',
    presetParty: 'Party',
    presetRetro: 'Retro',
    presetLunch: 'Lunch',
    seatsLabel: 'Seats Around Table (2–16, supports Name * weight)',
    seatsHint: 'One per line · e.g. Ramen * 2',
    promptsInputLabel: 'Prompt / Question Cards (one per line)',
    shuffleSeats: 'Shuffle Seats',
    historyTitle: 'Round History & Hit Counts',
    clearHistory: 'Clear Log',
    exportCsv: 'Export CSV',
    spinsCount: (n) => `${n} spins`,
    allEliminated: 'All seats picked! Click Restore All Seats to start a new round.',
    needTwoSeats: 'Add at least 2 seats to spin the bottle.',
  },
  'zh-CN': {
    stageTitle: '转瓶子与圆桌指向抽签台',
    spinBtn: '开始旋转',
    spinningBtn: '旋转减速中…',
    resetEliminated: '恢复全部席位',
    seatsBtn: '编辑席位',
    settingsBtn: '指针与规则',
    soundOn: '音效开启',
    soundOff: '已静音',
    skinLabel: '指针外观',
    skinBottle: '玻璃瓶',
    skinCompass: '罗盘针',
    skinArrow: '霓虹箭头',
    skinPen: '钢笔',
    pairModeLabel: '对向双人配对（瓶口 → 瓶底）',
    noRepeatLabel: '不重复淘汰模式',
    promptDeckLabel: '联动抽取任务/问题卡',
    selectedLabel: '瓶口指向',
    oppositeLabel: '对向搭档',
    promptLabel: '本轮题卡',
    clickToSpin: '点击圆桌中心或按 Space 键立即旋转',
    presetStandup: '站会轮流',
    presetParty: '聚会破冰',
    presetRetro: '复盘提问',
    presetLunch: '午饭决策',
    seatsLabel: '圆桌席位（2–16 项，支持 名称 * 权重）',
    seatsHint: '每行一项 · 如 拉面 * 2',
    promptsInputLabel: '问题 / 任务牌库（每行一条）',
    shuffleSeats: '打乱座位',
    historyTitle: '历史记录与命中分布',
    clearHistory: '清空记录',
    exportCsv: '导出 CSV',
    spinsCount: (n) => `已转 ${n} 次`,
    allEliminated: '全部席位均已抽完！点击“恢复全部席位”开启新一轮。',
    needTwoSeats: '请至少输入 2 个席位后再开始旋转。',
  },
  ja: {
    stageTitle: 'ボトルスピン＆円卓ピッカー',
    spinBtn: 'スピン開始',
    spinningBtn: '回転中…',
    resetEliminated: '全員を復活',
    seatsBtn: '席を編集',
    settingsBtn: 'ポインター・設定',
    soundOn: '効果音 ON',
    soundOff: 'ミュート',
    skinLabel: 'ポインター',
    skinBottle: 'ガラス瓶',
    skinCompass: 'コンパス',
    skinArrow: 'アロー',
    skinPen: '万年筆',
    pairModeLabel: '対角ペアリング（先端 → 反対側）',
    noRepeatLabel: '重複なし除外モード',
    promptDeckLabel: 'お題カードを同時抽選',
    selectedLabel: '選択',
    oppositeLabel: 'ペア',
    promptLabel: 'お題',
    clickToSpin: 'テーブル中央をクリック、または Space キーで回転',
    presetStandup: '朝会',
    presetParty: 'パーティー',
    presetRetro: '振り返り',
    presetLunch: 'ランチ',
    seatsLabel: '円卓の席（2〜16件・名前 * 重み に対応）',
    seatsHint: '1行1件 · 例: ラーメン * 2',
    promptsInputLabel: 'お題・質問カード（1行1件）',
    shuffleSeats: 'シャッフル',
    historyTitle: '履歴と当選カウント',
    clearHistory: '履歴を消去',
    exportCsv: 'CSV 出力',
    spinsCount: (n) => `${n} 回`,
    allEliminated: 'すべての席が選ばれました！「全員を復活」で再開できます。',
    needTwoSeats: 'スピンを開始するには2つ以上の席を入力してください。',
  },
}

export function SpinTheBottlePickerTool() {
  const { locale } = useI18n()
  const copy = useLocalizedCopy(COPY)
  const [preset, setPreset] = useState<DeckPreset | null>('standup')
  const [seatsInput, setSeatsInput] = useState(() => PRESET_SEATS.standup[locale])
  const [promptsInput, setPromptsInput] = useState(() => PRESET_PROMPTS.standup[locale])
  const [skin, setSkin] = useState<PointerSkin>('bottle')
  const [pairMode, setPairMode] = useState(true)
  const [noRepeat, setNoRepeat] = useState(false)
  const [drawPrompt, setDrawPrompt] = useState(true)
  const [soundEnabled, setSoundEnabled] = useState(true)
  const [showSeats, setShowSeats] = useState(false)
  const [showSettings, setShowSettings] = useState(false)

  const [eliminatedIds, setEliminatedIds] = useState<string[]>([])
  const [angleDeg, setAngleDeg] = useState(0)
  const [isSpinning, setIsSpinning] = useState(false)
  const [lastResult, setLastResult] = useState<SpinRecord | null>(null)
  const [history, setHistory] = useState<SpinRecord[]>([])

  const animRef = useRef<number | null>(null)
  const spinTokenRef = useRef(0)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const currentAngleRef = useRef(0)

  const seats = useMemo(() => parseSeats(seatsInput), [seatsInput])
  const prompts = useMemo(() => parsePrompts(promptsInput), [promptsInput])

  // Compute radial arc geometry for each seat (0 deg = 12 o'clock, clockwise)
  const seatArcs = useMemo(() => {
    const totalWeight = seats.reduce((acc, s) => acc + s.weight, 0) || 1
    let cursor = 0
    return seats.map((seat, idx) => {
      const span = (seat.weight / totalWeight) * 360
      const startDeg = cursor
      const midDeg = cursor + span / 2
      cursor += span
      return {
        ...seat,
        index: idx,
        startDeg,
        endDeg: cursor,
        midDeg,
        span,
        color: SEAT_COLORS[idx % SEAT_COLORS.length],
        eliminated: eliminatedIds.includes(seat.id),
      }
    })
  }, [seats, eliminatedIds])

  const activeArcs = useMemo(
    () => seatArcs.filter((a) => !a.eliminated),
    [seatArcs],
  )

  const playTone = useCallback(
    (freq: number, durationMs: number, gainPeak = 0.08, type: OscillatorType = 'triangle') => {
      if (!soundEnabled) return
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
        if (!audioCtxRef.current) audioCtxRef.current = new AudioCtx()
        const ctx = audioCtxRef.current
        if (ctx.state === 'suspended') void ctx.resume()
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.type = type
        osc.frequency.setValueAtTime(freq, ctx.currentTime)
        gain.gain.setValueAtTime(0.001, ctx.currentTime)
        gain.gain.exponentialRampToValueAtTime(gainPeak, ctx.currentTime + 0.008)
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + durationMs / 1000)
        osc.connect(gain)
        gain.connect(ctx.destination)
        osc.start()
        osc.stop(ctx.currentTime + durationMs / 1000 + 0.02)
      } catch {
        // Ignore audio autoplay block
      }
    },
    [soundEnabled],
  )

  const cancelSpin = useCallback(() => {
    spinTokenRef.current += 1
    if (animRef.current !== null) {
      cancelAnimationFrame(animRef.current)
      animRef.current = null
    }
    setIsSpinning(false)
  }, [])

  useEffect(() => {
    return () => {
      spinTokenRef.current += 1
      if (animRef.current !== null) cancelAnimationFrame(animRef.current)
      if (audioCtxRef.current) {
        void audioCtxRef.current.close()
        audioCtxRef.current = null
      }
    }
  }, [])

  const applyPreset = (nextPreset: DeckPreset) => {
    cancelSpin()
    setPreset(nextPreset)
    setSeatsInput(PRESET_SEATS[nextPreset][locale])
    setPromptsInput(PRESET_PROMPTS[nextPreset][locale])
    setEliminatedIds([])
    setLastResult(null)
  }

  const findSeatAtAngle = useCallback(
    (deg: number) => {
      const normalized = ((deg % 360) + 360) % 360
      return (
        seatArcs.find((a) => normalized >= a.startDeg && normalized < a.endDeg) ||
        seatArcs[0]
      )
    },
    [seatArcs],
  )

  const launchSpin = useCallback(() => {
    if (isSpinning || seats.length < 2 || activeArcs.length === 0) return

    const spinToken = ++spinTokenRef.current

    // CSPRNG weighted selection among active seats
    const totalActiveWeight = activeArcs.reduce((sum, a) => sum + a.weight, 0)
    let r = secureRandomFloat() * totalActiveWeight
    let targetArc = activeArcs[activeArcs.length - 1]
    for (const arc of activeArcs) {
      r -= arc.weight
      if (r <= 0) {
        targetArc = arc
        break
      }
    }

    // Random interior angle inside target seat arc (avoid hairline borders)
    const margin = Math.min(targetArc.span * 0.18, 6)
    const landModDeg =
      targetArc.startDeg + margin + secureRandomFloat() * Math.max(0.5, targetArc.span - margin * 2)

    const startAngle = currentAngleRef.current
    const startMod = ((startAngle % 360) + 360) % 360
    const extraTurns = (5 + Math.floor(secureRandomFloat() * 3)) * 360
    const delta = ((landModDeg - startMod + 360) % 360) + extraTurns
    const durationMs = 3100 + Math.round(secureRandomFloat() * 900)
    const startTs = performance.now()

    setIsSpinning(true)
    let lastTickBucket = Math.floor(startAngle / (360 / Math.max(4, seats.length)))

    const step = (now: number) => {
      if (spinTokenRef.current !== spinToken) return

      const t = Math.min(1, (now - startTs) / durationMs)
      // Quintic ease-out for tactile inertia deceleration
      const eased = 1 - (1 - t) ** 5
      const cur = startAngle + delta * eased
      currentAngleRef.current = cur
      setAngleDeg(cur)

      const bucket = Math.floor(cur / (360 / Math.max(4, seats.length)))
      if (bucket !== lastTickBucket) {
        lastTickBucket = bucket
        playTone(460 + (1 - t) * 240, 26, 0.045, 'triangle')
      }

      if (t < 1) {
        animRef.current = requestAnimationFrame(step)
      } else {
        animRef.current = null
        setIsSpinning(false)
        playTone(660, 120, 0.09, 'sine')
        window.setTimeout(() => playTone(880, 180, 0.09, 'sine'), 95)

        const oppositeArc =
          seats.length >= 2 ? findSeatAtAngle(landModDeg + 180) : undefined
        const chosenPrompt =
          drawPrompt && prompts.length > 0
            ? prompts[Math.floor(secureRandomFloat() * prompts.length)]
            : undefined

        const record: SpinRecord = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          round: 0,
          pickedLabel: targetArc.label,
          oppositeLabel:
            pairMode && oppositeArc && oppositeArc.id !== targetArc.id
              ? oppositeArc.label
              : undefined,
          prompt: chosenPrompt,
          angleDeg: Math.round(landModDeg),
          timestamp: new Date().toLocaleTimeString(),
        }

        setLastResult(record)
        setHistory((prev) => [{ ...record, round: prev.length + 1 }, ...prev])
        if (noRepeat) {
          setEliminatedIds((prev) => [...prev, targetArc.id])
        }
      }
    }

    animRef.current = requestAnimationFrame(step)
  }, [
    activeArcs,
    drawPrompt,
    findSeatAtAngle,
    isSpinning,
    noRepeat,
    pairMode,
    playTone,
    prompts,
    seats.length,
  ])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target) || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.code === 'Space') {
        e.preventDefault()
        launchSpin()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [launchSpin])

  const hitCounts = useMemo(() => {
    const map = new Map<string, number>()
    for (const h of history) {
      map.set(h.pickedLabel, (map.get(h.pickedLabel) || 0) + 1)
    }
    return [...map.entries()].sort((a, b) => b[1] - a[1])
  }, [history])

  const csvOutput = useMemo(() => {
    const rows = ['Round,Time,Selected,Opposite,BearingDeg,Prompt']
    for (const h of [...history].reverse()) {
      const esc = (s?: string) => `"${(s || '').replace(/"/g, '""')}"`
      rows.push(
        [h.round, esc(h.timestamp), esc(h.pickedLabel), esc(h.oppositeLabel), h.angleDeg, esc(h.prompt)].join(','),
      )
    }
    return rows.join('\n')
  }, [history])

  const handleExportCsv = () => {
    const blob = new Blob([csvOutput], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'spin-the-bottle-history.csv'
    a.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const handleShuffleSeats = () => {
    cancelSpin()
    const lines = seatsInput
      .split(/\r?\n/)
      .map((l: string) => l.trim())
      .filter(Boolean)
    for (let i = lines.length - 1; i > 0; i--) {
      const j = Math.floor(secureRandomFloat() * (i + 1))
      ;[lines[i], lines[j]] = [lines[j], lines[i]]
    }
    setSeatsInput(lines.join('\n'))
    setEliminatedIds([])
  }

  return (
    <div className="flex flex-1 flex-col gap-3">
      {/* Primary Interactive Circle Pointer Stage */}
      <ToolPanel className="lg:flex lg:flex-1 lg:flex-col">
        {/* Single-Row Studio Control Bar */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] pb-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="inline-flex items-center rounded-[var(--pt-radius-pill)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-0.5">
              {(
                [
                  ['standup', copy.presetStandup],
                  ['party', copy.presetParty],
                  ['retro', copy.presetRetro],
                  ['lunch', copy.presetLunch],
                ] as const
              ).map(([key, label]) => {
                const active = preset === key
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => applyPreset(key)}
                    className={cn(
                      'cursor-pointer rounded-[var(--pt-radius-pill)] px-2.5 py-1 text-xs font-semibold transition-colors',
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

            <ToolBadge tone="neutral">
              <span className="pt-mono tabular-nums">
                {activeArcs.length}/{seats.length}
              </span>
            </ToolBadge>
            {history.length > 0 && (
              <ToolBadge tone="neutral">
                <span className="pt-mono tabular-nums">{copy.spinsCount(history.length)}</span>
              </ToolBadge>
            )}
            {lastResult && (
              <ToolBadge tone="accent2">
                <span className="pt-mono tabular-nums">{lastResult.angleDeg}°</span>
              </ToolBadge>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <ToolButton
              variant={showSeats ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => {
                setShowSeats((v) => !v)
                setShowSettings(false)
              }}
            >
              <Users className="h-3.5 w-3.5" />
              <span>{copy.seatsBtn}</span>
            </ToolButton>
            <ToolButton
              variant={showSettings ? 'primary' : 'ghost'}
              size="sm"
              onClick={() => {
                setShowSettings((v) => !v)
                setShowSeats(false)
              }}
              aria-label={copy.settingsBtn}
              title={copy.settingsBtn}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
            </ToolButton>
            <ToolButton
              variant="ghost"
              size="sm"
              onClick={() => setSoundEnabled((v) => !v)}
              aria-label={soundEnabled ? copy.soundOn : copy.soundOff}
              title={soundEnabled ? copy.soundOn : copy.soundOff}
            >
              {soundEnabled ? (
                <Volume2 className="h-3.5 w-3.5" />
              ) : (
                <VolumeX className="h-3.5 w-3.5" />
              )}
            </ToolButton>
            {eliminatedIds.length > 0 && (
              <ToolButton
                variant="secondary"
                size="sm"
                onClick={() => setEliminatedIds([])}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{copy.resetEliminated}</span>
              </ToolButton>
            )}
          </div>
        </div>

        {/* Collapsible Pointer Skin & Rules Tray */}
        {showSettings && (
          <div className="mb-3 space-y-2.5 rounded-[var(--pt-radius-card)] border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="pt-label text-[var(--pt-ink-muted)]">{copy.skinLabel}</span>
              <div className="inline-flex flex-wrap items-center rounded-[var(--pt-radius-pill)] border border-[var(--pt-border)] bg-[var(--pt-surface)] p-0.5">
                {(
                  [
                    ['bottle', copy.skinBottle],
                    ['compass', copy.skinCompass],
                    ['arrow', copy.skinArrow],
                    ['pen', copy.skinPen],
                  ] as const
                ).map(([sk, label]) => (
                  <button
                    key={sk}
                    type="button"
                    aria-pressed={skin === sk}
                    onClick={() => setSkin(sk)}
                    className={cn(
                      'cursor-pointer rounded-[var(--pt-radius-pill)] px-2.5 py-1 text-xs font-semibold transition-colors',
                      skin === sk
                        ? 'bg-[var(--pt-ink)] text-[var(--pt-surface-elevated)]'
                        : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap gap-x-5 gap-y-2">
              <ToolToggle checked={pairMode} onChange={setPairMode} label={copy.pairModeLabel} />
              <ToolToggle checked={noRepeat} onChange={setNoRepeat} label={copy.noRepeatLabel} />
              <ToolToggle checked={drawPrompt} onChange={setDrawPrompt} label={copy.promptDeckLabel} />
            </div>
          </div>
        )}

        {/* Collapsible Seats & Prompts Drawer */}
        {showSeats && (
          <div className="mb-3 space-y-2.5 rounded-[var(--pt-radius-card)] border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-3">
            <div className="flex items-center justify-end">
              <ToolButton variant="ghost" size="sm" onClick={handleShuffleSeats}>
                <Shuffle className="h-3.5 w-3.5" />
                <span>{copy.shuffleSeats}</span>
              </ToolButton>
            </div>
            <div className={cn('grid gap-3', drawPrompt && 'sm:grid-cols-2')}>
              <ToolField label={copy.seatsLabel} hint={copy.seatsHint}>
                <ToolTextarea
                  rows={6}
                  value={seatsInput}
                  onChange={(e) => {
                    cancelSpin()
                    setPreset(null)
                    setSeatsInput(e.target.value)
                    setEliminatedIds([])
                  }}
                  className="pt-mono text-xs"
                />
              </ToolField>

              {drawPrompt && (
                <ToolField label={copy.promptsInputLabel}>
                  <ToolTextarea
                    rows={6}
                    value={promptsInput}
                    onChange={(e) => setPromptsInput(e.target.value)}
                    className="text-xs"
                  />
                </ToolField>
              )}
            </div>
          </div>
        )}

        {/* Centerpiece: SVG Circular Table + Result Band + Spin Button */}
        <div className="flex flex-col items-center gap-3 py-1 lg:my-auto">
          <div className="relative w-full max-w-[330px] select-none sm:max-w-[380px] lg:w-[clamp(300px,calc(100svh-25rem),430px)] lg:max-w-full">
            <svg
              viewBox="0 0 420 420"
              className={
                seats.length >= 2 && activeArcs.length > 0 && !isSpinning
                  ? 'aspect-square h-auto w-full cursor-pointer'
                  : 'aspect-square h-auto w-full cursor-default'
              }
              onClick={launchSpin}
              role="img"
              aria-label={copy.stageTitle}
            >
              <defs>
                <radialGradient id="ptTableGrad" cx="50%" cy="45%" r="55%">
                  <stop offset="0%" stopColor="var(--pt-surface-elevated)" />
                  <stop offset="100%" stopColor="var(--pt-surface-alt)" />
                </radialGradient>
                <linearGradient id="ptBottleGlass" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#0f766e" />
                  <stop offset="35%" stopColor="#14b8a6" />
                  <stop offset="65%" stopColor="#10b981" />
                  <stop offset="100%" stopColor="#065f46" />
                </linearGradient>
                <filter id="ptPointerShadow" x="-25%" y="-25%" width="150%" height="150%">
                  <feDropShadow dx="0" dy="5" stdDeviation="4" floodOpacity="0.28" />
                </filter>
              </defs>

              {/* Outer degree ring */}
              <circle
                cx="210"
                cy="210"
                r="196"
                fill="url(#ptTableGrad)"
                stroke="var(--pt-border)"
                strokeWidth="2"
              />

              {/* Proportional sector slices */}
              {seatArcs.map((arc) => {
                const rOuter = 192
                const rInner = 118
                const rad = (d: number) => ((d - 90) * Math.PI) / 180
                const x1 = 210 + rOuter * Math.cos(rad(arc.startDeg))
                const y1 = 210 + rOuter * Math.sin(rad(arc.startDeg))
                const x2 = 210 + rOuter * Math.cos(rad(arc.endDeg))
                const y2 = 210 + rOuter * Math.sin(rad(arc.endDeg))
                const ix1 = 210 + rInner * Math.cos(rad(arc.endDeg))
                const iy1 = 210 + rInner * Math.sin(rad(arc.endDeg))
                const ix2 = 210 + rInner * Math.cos(rad(arc.startDeg))
                const iy2 = 210 + rInner * Math.sin(rad(arc.startDeg))
                const largeArc = arc.span > 180 ? 1 : 0

                const pathD =
                  seats.length === 1
                    ? ''
                    : `M ${x1} ${y1} A ${rOuter} ${rOuter} 0 ${largeArc} 1 ${x2} ${y2} L ${ix1} ${iy1} A ${rInner} ${rInner} 0 ${largeArc} 0 ${ix2} ${iy2} Z`

                const labelR = 156
                const lx = 210 + labelR * Math.cos(rad(arc.midDeg))
                const ly = 210 + labelR * Math.sin(rad(arc.midDeg))
                const isWinner =
                  !isSpinning && lastResult?.pickedLabel === arc.label
                const isOpp =
                  !isSpinning && pairMode && lastResult?.oppositeLabel === arc.label

                return (
                  <g key={arc.id} opacity={arc.eliminated ? 0.25 : 1}>
                    {pathD && (
                      <path
                        d={pathD}
                        fill={arc.color}
                        fillOpacity={isWinner ? 0.42 : isOpp ? 0.26 : 0.14}
                        stroke={isWinner ? arc.color : 'var(--pt-border)'}
                        strokeWidth={isWinner ? 2.5 : 1}
                      />
                    )}
                    <circle
                      cx={210 + 186 * Math.cos(rad(arc.midDeg))}
                      cy={210 + 186 * Math.sin(rad(arc.midDeg))}
                      r={isWinner ? 5.5 : 3.5}
                      fill={arc.color}
                    />
                    <text
                      x={lx}
                      y={ly}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fill="var(--pt-ink)"
                      fontSize={seats.length > 10 ? 10 : 11.5}
                      fontWeight={isWinner ? 800 : 600}
                      textDecoration={arc.eliminated ? 'line-through' : undefined}
                    >
                      {arc.label.length > 12 ? `${arc.label.slice(0, 11)}…` : arc.label}
                    </text>
                  </g>
                )
              })}

              {/* Inner felt / studio dial */}
              <circle
                cx="210"
                cy="210"
                r="116"
                fill="var(--pt-surface)"
                stroke="var(--pt-border-strong)"
                strokeWidth="1.5"
              />
              <circle
                cx="210"
                cy="210"
                r="98"
                fill="none"
                stroke="var(--pt-border)"
                strokeDasharray="3 5"
                strokeWidth="1"
              />

              {/* Rotatable pointer (0 deg = pointing UP / 12 o'clock) */}
              <g
                transform={`rotate(${angleDeg} 210 210)`}
                filter="url(#ptPointerShadow)"
              >
                {skin === 'bottle' && (
                  <g>
                    {/* Bottle neck & lip */}
                    <rect x="200" y="108" width="20" height="8" rx="3" fill="#d9f99d" stroke="#064e3b" strokeWidth="1.5" />
                    <path
                      d="M 202 116 L 200 156 C 186 168 184 186 184 205 L 184 282 C 184 294 192 300 210 300 C 228 300 236 294 236 282 L 236 205 C 236 186 234 168 220 156 L 218 116 Z"
                      fill="url(#ptBottleGlass)"
                      stroke="#064e3b"
                      strokeWidth="2"
                    />
                    {/* Specular highlight */}
                    <path
                      d="M 196 176 L 194 282"
                      stroke="#ecfdf5"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                      opacity="0.55"
                    />
                    {/* Paper label */}
                    <rect x="190" y="206" width="40" height="48" rx="5" fill="#fef3c7" stroke="#b45309" strokeWidth="1.2" />
                    <line x1="197" y1="222" x2="223" y2="222" stroke="#92400e" strokeWidth="2" />
                    <line x1="201" y1="232" x2="219" y2="232" stroke="#b45309" strokeWidth="1.5" />
                    <circle cx="210" cy="242" r="3" fill="#f5326f" />
                  </g>
                )}

                {skin === 'compass' && (
                  <g>
                    <polygon points="210,104 224,210 210,224 196,210" fill="#f5326f" stroke="#7f1d1d" strokeWidth="1.5" />
                    <polygon points="210,312 224,210 210,196 196,210" fill="#d4d4d8" stroke="#52525b" strokeWidth="1.5" />
                    <circle cx="210" cy="210" r="11" fill="#eab308" stroke="#713f12" strokeWidth="2" />
                  </g>
                )}

                {skin === 'arrow' && (
                  <g>
                    <path
                      d="M 210 102 L 232 146 L 218 142 L 218 292 L 228 308 L 210 298 L 192 308 L 202 292 L 202 142 L 188 146 Z"
                      fill="var(--pt-accent)"
                      stroke="var(--pt-ink)"
                      strokeWidth="1.5"
                    />
                    <circle cx="210" cy="210" r="7" fill="var(--pt-surface)" />
                  </g>
                )}

                {skin === 'pen' && (
                  <g>
                    <polygon points="210,104 218,136 202,136" fill="#eab308" stroke="#713f12" strokeWidth="1.2" />
                    <rect x="200" y="136" width="20" height="148" rx="6" fill="#1e293b" stroke="#0f172a" strokeWidth="1.5" />
                    <rect x="199" y="180" width="22" height="8" fill="#eab308" />
                    <rect x="219" y="188" width="4" height="58" rx="2" fill="#eab308" />
                    <circle cx="210" cy="124" r="2" fill="#1e293b" />
                  </g>
                )}
              </g>

              {/* Center pivot cap */}
              <circle cx="210" cy="210" r="5" fill="var(--pt-ink)" />
            </svg>
          </div>

          {/* Reserved Result / Notice Band (zero CLS) */}
          <div className="flex min-h-[44px] w-full max-w-lg flex-col items-center justify-center gap-1.5 text-center">
            {seats.length < 2 ? (
              <span className="text-xs font-medium text-[var(--pt-danger)]">
                {copy.needTwoSeats}
              </span>
            ) : activeArcs.length === 0 ? (
              <span className="text-xs font-medium text-[var(--pt-ink)]">
                {copy.allEliminated}
              </span>
            ) : lastResult ? (
              <div className="w-full space-y-1.5 rounded-[var(--pt-radius-card)] border border-[var(--pt-border-strong)] bg-[var(--pt-surface-alt)] px-3.5 py-2">
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <ToolBadge tone="accent">{copy.selectedLabel}</ToolBadge>
                  <span className="pt-display text-lg font-extrabold text-[var(--pt-ink)]">
                    {lastResult.pickedLabel}
                  </span>
                  {lastResult.oppositeLabel && (
                    <>
                      <span className="text-xs text-[var(--pt-ink-muted)]">↔</span>
                      <ToolBadge tone="neutral">{copy.oppositeLabel}</ToolBadge>
                      <span className="text-sm font-bold text-[var(--pt-ink)]">
                        {lastResult.oppositeLabel}
                      </span>
                    </>
                  )}
                </div>
                {lastResult.prompt && (
                  <div className="text-xs text-[var(--pt-ink-soft)]">
                    <span className="pt-label mr-1.5">{copy.promptLabel}:</span>
                    {lastResult.prompt}
                  </div>
                )}
              </div>
            ) : null}
          </div>

          {/* Primary Spin Control */}
          <div className="flex flex-wrap items-center justify-center gap-2">
            {activeArcs.length === 0 && seats.length >= 2 ? (
              <ToolButton variant="primary" onClick={() => setEliminatedIds([])}>
                <RotateCcw className="h-4 w-4" />
                <span>{copy.resetEliminated}</span>
              </ToolButton>
            ) : (
              <ToolButton
                variant="primary"
                disabled={isSpinning || seats.length < 2}
                onClick={launchSpin}
                className="min-w-[168px]"
              >
                <Sparkles className="h-4 w-4" />
                <span>{isSpinning ? copy.spinningBtn : copy.spinBtn}</span>
              </ToolButton>
            )}
          </div>
        </div>
      </ToolPanel>

      {/* Externalized Click / Keyboard Hint */}
      <p className="px-1 text-center pt-mono text-xs text-[var(--pt-ink-muted)]">
        {copy.clickToSpin}
      </p>

      {/* History & Fairness Distribution (rendered only once a spin completes) */}
      {history.length > 0 && (
        <ToolPanel
          title={copy.historyTitle}
          actions={
            <div className="flex items-center gap-1.5">
              <CopyButton value={csvOutput} />
              <ToolButton variant="secondary" size="sm" onClick={handleExportCsv}>
                <Download className="h-3.5 w-3.5" />
                <span>{copy.exportCsv}</span>
              </ToolButton>
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => {
                  setHistory([])
                  setLastResult(null)
                }}
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{copy.clearHistory}</span>
              </ToolButton>
            </div>
          }
        >
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="space-y-1.5 lg:col-span-7">
              {history.slice(0, 12).map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <ToolBadge tone="accent">#{item.round}</ToolBadge>
                    <span className="font-bold text-[var(--pt-ink)]">{item.pickedLabel}</span>
                    {item.oppositeLabel && (
                      <span className="text-[var(--pt-ink-muted)]">↔ {item.oppositeLabel}</span>
                    )}
                    {item.prompt && (
                      <span className="max-w-xs truncate text-xs text-[var(--pt-ink-soft)]">
                        · {item.prompt}
                      </span>
                    )}
                  </div>
                  <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                    {item.angleDeg}° · {item.timestamp}
                  </span>
                </div>
              ))}
            </div>

            <div className="space-y-2 lg:col-span-5">
              {hitCounts.map(([name, count]) => {
                const pct = Math.round((count / history.length) * 100)
                return (
                  <div key={name} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[var(--pt-ink)]">{name}</span>
                      <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                        {count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--pt-surface-alt)]">
                      <div
                        className="h-full rounded-full bg-[var(--pt-accent)] transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </ToolPanel>
      )}
    </div>
  )
}
