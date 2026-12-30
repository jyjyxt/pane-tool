import {
  Download,
  RotateCcw,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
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

type PickerMode = 'custom' | 'fortune'

interface LotEntry {
  id: string
  label: string
  weight: number
}

interface DrawRecord {
  id: string
  stickNo: number
  label: string
  detail?: string
  tier?: string
  timestamp: string
  mode: PickerMode
}

interface FortuneTier {
  id: string
  weight: number
  tone: 'accent' | 'accent2' | 'success' | 'neutral' | 'danger'
  name: Record<LocaleId, string>
  tips: Record<LocaleId, string[]>
}

const FORTUNE_TIERS: FortuneTier[] = [
  {
    id: 'daikichi',
    weight: 16,
    tone: 'accent',
    name: { en: 'Great Blessing (Daikichi)', 'zh-CN': '上上签 · 大吉', ja: '大吉' },
    tips: {
      en: [
        'Bold momentum pays off today — ship the idea you have been refining.',
        'An unexpected conversation opens a shortcut you did not plan for.',
        'High-clarity window: tackle the hardest task first while energy peaks.',
      ],
      'zh-CN': [
        '顺势而为正当时，把酝酿已久的想法果断推进落地。',
        '今天容易在交流中遇到意料之外的贵人或捷径。',
        '状态极佳的黄金窗口，先拿下最难的那件事。',
      ],
      ja: [
        '追い風が吹いています。温めていた企画を一気に形にする好機。',
        '何気ない会話から思わぬ近道やヒントが見つかりそう。',
        '集中力が冴える一日。いちばん重要な課題から着手すると吉。',
      ],
    },
  },
  {
    id: 'chukichi',
    weight: 26,
    tone: 'success',
    name: { en: 'Middle Blessing (Chukichi)', 'zh-CN': '上签 · 中吉', ja: '中吉' },
    tips: {
      en: [
        'Steady craftsmanship beats speed — review details once more before sending.',
        'Collaborating with one trusted partner doubles today’s output.',
        'Good fortune grows through small, consistent follow-through.',
      ],
      'zh-CN': [
        '稳中求进胜过盲目求快，发出前多复核一遍细节会有回报。',
        '找一位靠谱伙伴结对推进，效率将直接翻倍。',
        '好运藏在持续兑现的小承诺里，按节奏走即可。',
      ],
      ja: [
        'スピードより丁寧さが鍵。仕上げの確認を一度挟むと成果が安定。',
        '信頼できる相棒と協力すると想定以上の進展が得られます。',
        '小さな積み重ねが確かな好結果へつながる日。',
      ],
    },
  },
  {
    id: 'shokichi',
    weight: 26,
    tone: 'accent2',
    name: { en: 'Small Blessing (Shokichi)', 'zh-CN': '中平签 · 小吉', ja: '小吉' },
    tips: {
      en: [
        'Clear out two tiny nagging chores first; your headspace will immediately lighten.',
        'Listen twice before deciding — the missing clue is already in the room.',
        'A quiet win today sets up a much bigger milestone next week.',
      ],
      'zh-CN': [
        '先清掉两件拖延已久的小事，大脑立刻会轻松许多。',
        '做决定前多听两句，关键线索其实就在眼前。',
        '今天的小小进展，正在为下周的大节点铺路。',
      ],
      ja: [
        '後回しにしていた小さな用事を2つ片づけると視界がすっきりします。',
        '判断を急がず周囲の声に耳を傾けると、見落としに気づけそう。',
        '控えめながら確かな前進。来週の大きな飛躍への布石になります。',
      ],
    },
  },
  {
    id: 'suekichi',
    weight: 22,
    tone: 'neutral',
    name: { en: 'Future Blessing (Suekichi)', 'zh-CN': '平签 · 末吉', ja: '末吉' },
    tips: {
      en: [
        'Patience is your superpower right now — let drafts rest before finalizing.',
        'Invest 20 minutes organizing notes or tools; future-you will cheer.',
        'Progress arrives late in the afternoon; stay calm through early friction.',
      ],
      'zh-CN': [
        '此刻耐心是最强武器，把方案沉淀片刻再拍板更稳妥。',
        '花 20 分钟整理笔记或工具箱，未来的你会非常感谢现在。',
        '转机多在后半段出现，前期的小卡顿不必焦虑。',
      ],
      ja: [
        '焦らず熟成させる時期。下書きを一晩寝かせると質が一段上がります。',
        '20 分だけ道具やメモを整理すると、後の作業が驚くほど滑らかに。',
        '後半から運気が上向きます。序盤のもたつきは気にしすぎずに。',
      ],
    },
  },
  {
    id: 'kyo',
    weight: 10,
    tone: 'danger',
    name: { en: 'Caution Stick (Kyo)', 'zh-CN': '下签 · 宜慎行', ja: '凶（慎重運）' },
    tips: {
      en: [
        'Back up your files, double-check recipients, and avoid impulse commitments.',
        'Treat today as a defense & refactor day rather than launching risky changes.',
        'Take a proper break and hydrate — slowing down prevents avoidable mistakes.',
      ],
      'zh-CN': [
        '记得备份文件、核对发送对象，今天尽量避免冲动做重大承诺。',
        '把今天当成复盘、重构与休整日，而非冒进上线高风险改动。',
        '适当停下来喝杯水休息片刻，放慢半拍就能避开大多数坑。',
      ],
      ja: [
        'バックアップと宛先確認を徹底。衝動的な即断は避けるのが無難です。',
        '大きな賭けより、守り・整理・リファクタリングに充てると厄除けに。',
        'こまめに休憩を挟みましょう。一呼吸おくだけでミスを防げます。',
      ],
    },
  },
]

const CUSTOM_PRESETS: Record<LocaleId, Record<string, string>> = {
  en: {
    standup: 'Alice\nBen\nChloe\nDavid\nElena\nFrank\nGrace\nHiro',
    lunch: 'Ramen Bar *2\nTaco Truck *2\nSushi Belt\nMediterranean Bowl\nNeapolitan Pizza *2\nThai Curry',
    prizes: 'Grand Prize: Mechanical Keyboard *1\nNoise-Canceling Earbuds *2\nCoffee Gift Card *5\nDesk Mat *6\nSticker Pack *10',
  },
  'zh-CN': {
    standup: '林知夏\n陈宇航\n周思齐\n吴嘉禾\n郑明远\n苏晚晴\n陆景行\n许清欢',
    lunch: '牛肉拉面 *2\n川味冒菜 *2\n日式猪排饭\n轻食沙拉碗\n广式烧腊 *2\n泰式咖喱鸡',
    prizes: '特等奖 · 客制化机械键盘 *1\n一等奖 · 降噪耳机 *2\n二等奖 · 精品咖啡券 *5\n三等奖 · 桌垫礼盒 *6\n参与奖 · 贴纸套装 *10',
  },
  ja: {
    standup: '佐藤\n鈴木\n高橋\n田中\n伊藤\n渡辺\n山本\n中村',
    lunch: '醤油ラーメン *2\n海鮮丼\nスパイスカレー *2\nとんかつ定食\n生パスタ\n麻婆豆腐定食',
    prizes: '特賞：メカニカルキーボード *1\n1等：ノイズキャンセリングイヤホン *2\n2等：コーヒーギフト券 *5\n3等：デスクマット *6\n参加賞：ステッカーセット *10',
  },
}

function csprngFloat(): number {
  const buf = new Uint32Array(1)
  crypto.getRandomValues(buf)
  return buf[0] / 4294967296
}

function csprngInt(maxExclusive: number): number {
  if (maxExclusive <= 1) return 0
  const maxUint32 = 4294967296
  const limit = maxUint32 - (maxUint32 % maxExclusive)
  const buf = new Uint32Array(1)
  let val = 0
  do {
    crypto.getRandomValues(buf)
    val = buf[0]
  } while (val >= limit)
  return val % maxExclusive
}

function parseLotLines(raw: string): LotEntry[] {
  const out: LotEntry[] = []
  raw.split(/\r?\n/).forEach((line, idx) => {
    const trimmed = line.trim()
    if (!trimmed) return
    let label = trimmed
    let weight = 1
    const match = trimmed.match(/^(.*?)\s*[*×:]\s*(\d+(?:\.\d+)?)$/)
    if (match && match[1].trim()) {
      label = match[1].trim()
      const parsed = Number(match[2])
      weight = Number.isFinite(parsed) ? Math.min(10000, Math.max(0.01, parsed)) : 1
    }
    out.push({ id: `lot-${idx}-${label}`, label, weight })
  })
  return out
}

function pickWeightedIndex<T extends { weight: number }>(items: T[]): number {
  const total = items.reduce((acc, item) => acc + item.weight, 0)
  if (!Number.isFinite(total) || total <= 0) return csprngInt(items.length)
  let target = csprngFloat() * total
  for (let i = 0; i < items.length; i++) {
    target -= items[i].weight
    if (target <= 0) return i
  }
  return items.length - 1
}

function playBambooRattle(muted: boolean) {
  if (muted || typeof window === 'undefined') return
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    const ctx = new AudioCtx()
    const now = ctx.currentTime
    // Wooden clacks during shake
    const hits = [0, 0.09, 0.17, 0.27, 0.36, 0.48, 0.62]
    hits.forEach((offset, idx) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(520 + (idx % 3) * 140 + Math.random() * 60, now + offset)
      osc.frequency.exponentialRampToValueAtTime(190, now + offset + 0.045)
      gain.gain.setValueAtTime(0.001, now + offset)
      gain.gain.linearRampToValueAtTime(0.14, now + offset + 0.006)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.055)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(now + offset)
      osc.stop(now + offset + 0.06)
    })
    // Bright reveal bell at end
    const bell = ctx.createOscillator()
    const bellGain = ctx.createGain()
    bell.type = 'sine'
    bell.frequency.setValueAtTime(880, now + 0.78)
    bell.frequency.exponentialRampToValueAtTime(1320, now + 0.88)
    bellGain.gain.setValueAtTime(0.001, now + 0.78)
    bellGain.gain.linearRampToValueAtTime(0.12, now + 0.8)
    bellGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.3)
    bell.connect(bellGain)
    bellGain.connect(ctx.destination)
    bell.start(now + 0.78)
    bell.stop(now + 1.32)

    window.setTimeout(() => {
      ctx.close().catch(() => undefined)
    }, 1600)
  } catch {
    // Ignore audio context blocks
  }
}

const COPY: Record<
  LocaleId,
  {
    modeCustom: string
    modeFortune: string
    setupBtn: string
    shakeBtn: string
    shakingBtn: string
    drawCount: string
    noRepeat: string
    resetPool: string
    soundOn: string
    soundOff: string
    clickCylinderHint: string
    emptyPoolMsg: string
    entriesTitle: string
    entriesHint: string
    presetStandup: string
    presetLunch: string
    presetPrizes: string
    fortuneTitle: string
    fortuneSubtitle: string
    historyTitle: string
    exportCsv: string
    clearHistory: string
    statDraws: string
    statRemaining: string
    statLastStick: string
    stickPrefix: string
    cylinderLabel: string
  }
> = {
  en: {
    modeCustom: 'Custom Lots',
    modeFortune: 'Omikuji Fortune',
    setupBtn: 'Lots & Odds',
    shakeBtn: 'Shake & Draw Stick',
    shakingBtn: 'Shaking Cylinder…',
    drawCount: 'Sticks per Draw',
    noRepeat: 'No-Repeat Elimination',
    resetPool: 'Refill Cylinder',
    soundOn: 'Sound On',
    soundOff: 'Muted',
    clickCylinderHint: 'Click the cylinder or press Shake to rattle the sticks',
    emptyPoolMsg: 'All sticks have been drawn — click Refill Cylinder to start a new round.',
    entriesTitle: 'Lot Entries & Optional Weights',
    entriesHint: 'One item per line. Add *weight (e.g. Grand Prize *3) for weighted odds.',
    presetStandup: 'Standup',
    presetLunch: 'Lunch',
    presetPrizes: 'Prizes',
    fortuneTitle: 'Traditional Fortune Odds',
    fortuneSubtitle: 'Uses CSPRNG weighted probability across 5 classic tiers & 100 stick numbers.',
    historyTitle: 'Draw History Log',
    exportCsv: 'Export CSV',
    clearHistory: 'Clear',
    statDraws: 'Draws',
    statRemaining: 'Pool',
    statLastStick: 'Last',
    stickPrefix: 'STICK',
    cylinderLabel: 'LOT TUBE',
  },
  'zh-CN': {
    modeCustom: '自定义签筒',
    modeFortune: '经典灵签',
    setupBtn: '签文与概率',
    shakeBtn: '摇动签筒抽签',
    shakingBtn: '正在摇签…',
    drawCount: '单次抽出签数',
    noRepeat: '不重复淘汰（抽完即止）',
    resetPool: '重新装满签筒',
    soundOn: '音效开启',
    soundOff: '已静音',
    clickCylinderHint: '点击签筒或按钮，即可摇晃出签并播放竹签碰撞音效',
    emptyPoolMsg: '签筒中的签已全部抽完，请点击「重新装满签筒」开始新一轮。',
    entriesTitle: '签文 / 名单列表（支持权重）',
    entriesHint: '每行一条；可在末尾加 *权重（如「特等奖 *1」或「拉面 *3」）。',
    presetStandup: '站会',
    presetLunch: '午饭',
    presetPrizes: '奖池',
    fortuneTitle: '经典灵签权重分布',
    fortuneSubtitle: '基于 CSPRNG 按 5 档传统吉凶权重与 01–100 签号公平摇出。',
    historyTitle: '抽签历史记录',
    exportCsv: '导出 CSV',
    clearHistory: '清空',
    statDraws: '已抽',
    statRemaining: '剩余',
    statLastStick: '签号',
    stickPrefix: '第',
    cylinderLabel: '灵签筒',
  },
  ja: {
    modeCustom: 'カスタムくじ',
    modeFortune: '定番おみくじ',
    setupBtn: '設定・確率',
    shakeBtn: '筒を振って引く',
    shakingBtn: 'シャッフル中…',
    drawCount: '1回の本数',
    noRepeat: '重複なし（引いたくじを除外）',
    resetPool: '筒を補充',
    soundOn: '効果音オン',
    soundOff: 'ミュート',
    clickCylinderHint: '筒をクリックするかボタンを押して竹くじをシャッフル',
    emptyPoolMsg: 'すべてのくじを引き切りました。「筒を補充」で再開できます。',
    entriesTitle: 'くじ項目・重み設定',
    entriesHint: '1行につき1項目。末尾に *重み（例：ラーメン *2）で確率を調整できます。',
    presetStandup: '朝会',
    presetLunch: 'ランチ',
    presetPrizes: '景品',
    fortuneTitle: 'おみくじ排出バランス',
    fortuneSubtitle: 'CSPRNG により5段階の運勢と1〜100番の竹くじ番号を公平に抽選します。',
    historyTitle: '抽選履歴ログ',
    exportCsv: 'CSV 出力',
    clearHistory: '履歴消去',
    statDraws: '回数',
    statRemaining: '残り',
    statLastStick: '直近',
    stickPrefix: '第',
    cylinderLabel: 'おみくじ',
  },
}

const VISIBLE_STICKS = Array.from({ length: 15 }, (_, idx) => ({
  idx,
  x: 92 + idx * 8.2,
  tilt: -11 + idx * 1.55,
  height: 112 + ((idx * 17) % 24),
}))

export function FortuneStickPickerTool() {
  const c = useLocalizedCopy(COPY)
  const [localeGuess, setLocaleGuess] = useState<LocaleId>('en')

  // Detect active locale from copy to format fortune strings cleanly
  useEffect(() => {
    if (c.cylinderLabel === '灵签筒') setLocaleGuess('zh-CN')
    else if (c.cylinderLabel === 'おみくじ') setLocaleGuess('ja')
    else setLocaleGuess('en')
  }, [c.cylinderLabel])

  const [mode, setMode] = useState<PickerMode>('custom')
  const [setupOpen, setSetupOpen] = useState(false)
  const [rawEntries, setRawEntries] = useState(CUSTOM_PRESETS.en.lunch)
  const [noRepeat, setNoRepeat] = useState(true)
  const [drawCount, setDrawCount] = useState(1)
  const [muted, setMuted] = useState(false)
  const [drawnIds, setDrawnIds] = useState<string[]>([])
  const [shaking, setShaking] = useState(false)
  const [shakeFrame, setShakeFrame] = useState(0)
  const [latestResults, setLatestResults] = useState<DrawRecord[]>([])
  const [history, setHistory] = useState<DrawRecord[]>([])
  const [stickPopped, setStickPopped] = useState(false)
  const rafIdRef = useRef<number | null>(null)

  const cancelPendingShake = useCallback(() => {
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current)
      rafIdRef.current = null
    }
    setShaking(false)
    setShakeFrame(0)
  }, [])

  useEffect(() => {
    return () => {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current)
        rafIdRef.current = null
      }
    }
  }, [])

  // Keep default preset aligned when user hasn't edited entries yet
  const userEditedRef = useRef(false)
  useEffect(() => {
    if (!userEditedRef.current) {
      setRawEntries(CUSTOM_PRESETS[localeGuess].lunch)
      setDrawnIds([])
    }
  }, [localeGuess])

  const allEntries = useMemo(() => parseLotLines(rawEntries), [rawEntries])
  const availableEntries = useMemo(() => {
    if (!noRepeat) return allEntries
    const drawnSet = new Set(drawnIds)
    return allEntries.filter((e) => !drawnSet.has(e.id))
  }, [allEntries, drawnIds, noRepeat])

  const totalWeight = useMemo(
    () =>
      mode === 'custom'
        ? availableEntries.reduce((s, e) => s + e.weight, 0)
        : FORTUNE_TIERS.reduce((s, t) => s + t.weight, 0),
    [mode, availableEntries],
  )

  const handleShakeAndDraw = useCallback(() => {
    if (shaking) return
    if (mode === 'custom' && availableEntries.length === 0) return

    setShaking(true)
    setStickPopped(false)
    playBambooRattle(muted)

    const start = performance.now()
    const duration = 760

    const animate = (now: number) => {
      const progress = (now - start) / duration
      if (progress < 1) {
        setShakeFrame(Math.sin(progress * Math.PI * 12) * (1 - progress * 0.35))
        rafIdRef.current = requestAnimationFrame(animate)
      } else {
        rafIdRef.current = null
        setShakeFrame(0)
        setShaking(false)
        setStickPopped(true)

        const timestamp = new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
        const results: DrawRecord[] = []

        if (mode === 'custom') {
          const working = [...availableEntries]
          const count = noRepeat ? Math.min(drawCount, working.length) : drawCount
          const newlyDrawnIds: string[] = []
          for (let i = 0; i < count; i++) {
            const pickIdx = pickWeightedIndex(working)
            const chosen = working[pickIdx]
            const stickNo = csprngInt(99) + 1
            results.push({
              id: `${Date.now()}-${i}-${stickNo}`,
              stickNo,
              label: chosen.label,
              timestamp,
              mode: 'custom',
            })
            if (noRepeat) {
              newlyDrawnIds.push(chosen.id)
              working.splice(pickIdx, 1)
            }
          }
          if (noRepeat && newlyDrawnIds.length > 0) {
            setDrawnIds((prev) => [...prev, ...newlyDrawnIds])
          }
        } else {
          const count = drawCount
          for (let i = 0; i < count; i++) {
            const tierIdx = pickWeightedIndex(FORTUNE_TIERS)
            const tier = FORTUNE_TIERS[tierIdx]
            const tipPool = tier.tips[localeGuess]
            const tip = tipPool[csprngInt(tipPool.length)]
            const stickNo = csprngInt(100) + 1
            results.push({
              id: `${Date.now()}-${i}-${stickNo}`,
              stickNo,
              label: tier.name[localeGuess],
              detail: tip,
              tier: tier.id,
              timestamp,
              mode: 'fortune',
            })
          }
        }

        setLatestResults(results)
        setHistory((prev) => [...results, ...prev].slice(0, 200))
      }
    }

    rafIdRef.current = requestAnimationFrame(animate)
  }, [shaking, mode, availableEntries, muted, drawCount, noRepeat, localeGuess])

  const markdownHistory = useMemo(() => {
    if (history.length === 0) return ''
    const lines = ['| # | Stick | Result | Time |', '| --- | --- | --- | --- |']
    history.forEach((row, i) => {
      lines.push(
        `| ${history.length - i} | #${String(row.stickNo).padStart(2, '0')} | ${row.label} | ${row.timestamp} |`,
      )
    })
    return lines.join('\n')
  }, [history])

  const handleExportCsv = () => {
    if (history.length === 0) return
    const rows = [
      ['Index', 'StickNo', 'Mode', 'Result', 'Detail', 'Time'],
      ...history.map((r, i) => [
        String(history.length - i),
        String(r.stickNo),
        r.mode,
        r.label,
        r.detail ?? '',
        r.timestamp,
      ]),
    ]
    const csv = rows
      .map((cols) => cols.map((v) => `"${v.replaceAll('"', '""')}"`).join(','))
      .join('\n')
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `fortune-sticks-${Date.now()}.csv`
    a.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const lastStickStr =
    latestResults.length > 0 ? `#${String(latestResults[0].stickNo).padStart(2, '0')}` : '—'

  return (
    <div className="flex flex-1 flex-col gap-3">
      <ToolPanel className="lg:flex lg:flex-1 lg:flex-col">
        {/* Single-Row Top Studio Bar */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] pb-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center rounded-[var(--pt-radius-pill)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-0.5">
              <button
                type="button"
                aria-pressed={mode === 'custom'}
                onClick={() => {
                  cancelPendingShake()
                  setMode('custom')
                }}
                className={cn(
                  'inline-flex cursor-pointer items-center gap-1 rounded-[var(--pt-radius-pill)] px-2.5 py-1 text-xs font-semibold transition-colors',
                  mode === 'custom'
                    ? 'bg-[var(--pt-ink)] text-[var(--pt-surface-elevated)]'
                    : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                )}
              >
                <Shuffle className="h-3.5 w-3.5" />
                <span>{c.modeCustom}</span>
              </button>
              <button
                type="button"
                aria-pressed={mode === 'fortune'}
                onClick={() => {
                  cancelPendingShake()
                  setMode('fortune')
                }}
                className={cn(
                  'inline-flex cursor-pointer items-center gap-1 rounded-[var(--pt-radius-pill)] px-2.5 py-1 text-xs font-semibold transition-colors',
                  mode === 'fortune'
                    ? 'bg-[var(--pt-ink)] text-[var(--pt-surface-elevated)]'
                    : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                )}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{c.modeFortune}</span>
              </button>
            </div>

            {mode === 'custom' && (
              <div className="inline-flex items-center rounded-[var(--pt-radius-pill)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-0.5">
                {(
                  [
                    [c.presetStandup, CUSTOM_PRESETS[localeGuess].standup],
                    [c.presetLunch, CUSTOM_PRESETS[localeGuess].lunch],
                    [c.presetPrizes, CUSTOM_PRESETS[localeGuess].prizes],
                  ] as const
                ).map(([label, presetStr]) => {
                  const active = rawEntries.trim() === presetStr.trim()
                  return (
                    <button
                      key={label}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        cancelPendingShake()
                        userEditedRef.current = true
                        setRawEntries(presetStr)
                        setDrawnIds([])
                      }}
                      className={cn(
                        'cursor-pointer rounded-[var(--pt-radius-pill)] px-2 py-1 text-xs font-semibold transition-colors',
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
            )}

            <div className="flex items-center gap-2 pt-mono text-xs tabular-nums text-[var(--pt-ink-muted)]">
              <span>
                {c.statDraws} {history.length}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {c.statRemaining}{' '}
                {mode === 'custom' ? `${availableEntries.length}/${allEntries.length}` : '100'}
              </span>
              {latestResults.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    {c.statLastStick} {lastStickStr}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <ToolButton
              size="sm"
              variant="ghost"
              onClick={() => setMuted((m) => !m)}
              aria-label={muted ? c.soundOff : c.soundOn}
              title={muted ? c.soundOff : c.soundOn}
            >
              {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
            </ToolButton>

            <ToolButton
              size="sm"
              variant={setupOpen ? 'primary' : 'secondary'}
              onClick={() => setSetupOpen((v) => !v)}
              aria-expanded={setupOpen}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>{c.setupBtn}</span>
            </ToolButton>
          </div>
        </div>

        {/* Collapsible Lots / Fortune Odds Drawer */}
        {setupOpen && (
          <div className="mb-3 rounded-lg border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3">
            {mode === 'custom' ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] pb-2">
                  <ToolToggle checked={noRepeat} onChange={setNoRepeat} label={c.noRepeat} />
                  {noRepeat && drawnIds.length > 0 && (
                    <ToolButton
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        cancelPendingShake()
                        setDrawnIds([])
                      }}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>{c.resetPool}</span>
                    </ToolButton>
                  )}
                </div>

                <ToolField label={c.entriesTitle} hint={c.entriesHint}>
                  <ToolTextarea
                    rows={5}
                    value={rawEntries}
                    onChange={(e) => {
                      cancelPendingShake()
                      userEditedRef.current = true
                      setRawEntries(e.target.value)
                      setDrawnIds([])
                    }}
                    className="pt-mono text-xs"
                  />
                </ToolField>

                {allEntries.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {allEntries.slice(0, 18).map((entry) => {
                      const isDrawn = noRepeat && drawnIds.includes(entry.id)
                      const pct =
                        totalWeight > 0 && !isDrawn
                          ? ((entry.weight / totalWeight) * 100).toFixed(1)
                          : '0'
                      return (
                        <span
                          key={entry.id}
                          className={cn(
                            'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs',
                            isDrawn
                              ? 'border-[var(--pt-border-subtle)] text-[var(--pt-ink-muted)] line-through opacity-55'
                              : 'border-[var(--pt-border)] bg-[var(--pt-surface)] text-[var(--pt-ink)]',
                          )}
                        >
                          <span>{entry.label}</span>
                          {!isDrawn && (
                            <span className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                              {pct}%
                            </span>
                          )}
                        </span>
                      )
                    })}
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="pt-label">{c.fortuneTitle}</span>
                  <span className="text-xs text-[var(--pt-ink-muted)]">{c.fortuneSubtitle}</span>
                </div>
                <div className="grid gap-2 sm:grid-cols-5">
                  {FORTUNE_TIERS.map((tier) => (
                    <div
                      key={tier.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[var(--pt-border)] bg-[var(--pt-surface)] px-2.5 py-2"
                    >
                      <ToolBadge tone={tier.tone}>{tier.name[localeGuess]}</ToolBadge>
                      <span className="pt-mono text-xs font-semibold text-[var(--pt-ink)]">
                        {tier.weight}%
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Centered Bamboo Cylinder Stage */}
        <div className="flex flex-col items-center justify-center gap-3 py-1 lg:my-auto">
          <button
            type="button"
            onClick={handleShakeAndDraw}
            disabled={shaking || (mode === 'custom' && availableEntries.length === 0)}
            className="group relative w-full max-w-[290px] cursor-pointer rounded-2xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3 transition-colors hover:border-[var(--pt-border-strong)] disabled:cursor-not-allowed disabled:opacity-60 lg:w-[clamp(230px,calc(100svh-27rem),320px)] lg:max-w-full"
          >
            <svg viewBox="0 0 300 320" className="mx-auto aspect-[300/320] h-auto w-full select-none">
                <defs>
                  <linearGradient id="pt-bamboo-body" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#6b3410" />
                    <stop offset="28%" stopColor="#a1551c" />
                    <stop offset="55%" stopColor="#c4722c" />
                    <stop offset="85%" stopColor="#864112" />
                    <stop offset="100%" stopColor="#522408" />
                  </linearGradient>
                  <linearGradient id="pt-stick-wood" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#fde68a" />
                    <stop offset="50%" stopColor="#f5d08a" />
                    <stop offset="100%" stopColor="#d49b54" />
                  </linearGradient>
                </defs>

                {/* Floor shadow */}
                <ellipse cx="150" cy="296" rx="74" ry="12" fill="rgba(0,0,0,0.22)" />

                <g
                  transform={`translate(${shakeFrame * 14}, ${Math.abs(shakeFrame) * -6}) rotate(${shakeFrame * 9}, 150, 210)`}
                >
                  {/* Back cylinder rim */}
                  <ellipse cx="150" cy="144" rx="58" ry="16" fill="#3a1906" />

                  {/* Bundle of wooden sticks inside */}
                  {VISIBLE_STICKS.map((s) => {
                    const jitterY = shaking
                      ? Math.sin(shakeFrame * 8 + s.idx) * 14
                      : 0
                    return (
                      <g
                        key={s.idx}
                        transform={`translate(${s.x}, ${148 - s.height + jitterY}) rotate(${s.tilt}, 4, ${s.height})`}
                      >
                        <rect
                          x="0"
                          y="0"
                          width="9"
                          height={s.height}
                          rx="3"
                          fill="url(#pt-stick-wood)"
                          stroke="#8a5a26"
                          strokeWidth="1"
                        />
                        <rect x="0" y="0" width="9" height="14" rx="2" fill="#dc2626" opacity="0.88" />
                      </g>
                    )
                  })}

                  {/* Rising Winner Stick */}
                  {stickPopped && latestResults.length > 0 && (
                    <g transform="translate(142, 10)">
                      <rect
                        x="0"
                        y="0"
                        width="16"
                        height="148"
                        rx="4"
                        fill="#fef3c7"
                        stroke="#b45309"
                        strokeWidth="1.6"
                      />
                      <rect x="0" y="0" width="16" height="22" rx="3" fill="#e11d48" />
                      <text
                        x="8"
                        y="56"
                        textAnchor="middle"
                        fill="#78350f"
                        fontSize="9"
                        fontWeight="800"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {String(latestResults[0].stickNo).padStart(2, '0')}
                      </text>
                      <circle cx="8" cy="11" r="3" fill="#fde68a" />
                    </g>
                  )}

                  {/* Front cylinder body (hexagonal shading) */}
                  <path
                    d="M92,144 L208,144 L200,286 Q150,302 100,286 Z"
                    fill="url(#pt-bamboo-body)"
                    stroke="#451a03"
                    strokeWidth="2"
                  />

                  {/* Decorative gold rings */}
                  <path
                    d="M94,168 Q150,180 206,168"
                    fill="none"
                    stroke="#fbbf24"
                    strokeWidth="3"
                    opacity="0.85"
                  />
                  <path
                    d="M99,264 Q150,276 201,264"
                    fill="none"
                    stroke="#fbbf24"
                    strokeWidth="3"
                    opacity="0.85"
                  />

                  {/* Front lip curve */}
                  <path
                    d="M92,144 Q150,162 208,144"
                    fill="none"
                    stroke="#fde68a"
                    strokeWidth="2.5"
                    opacity="0.65"
                  />

                  {/* Center red plaque */}
                  <rect
                    x="126"
                    y="186"
                    width="48"
                    height="66"
                    rx="6"
                    fill="#991b1b"
                    stroke="#fbbf24"
                    strokeWidth="2"
                  />
                  <text
                    x="150"
                    y="224"
                    textAnchor="middle"
                    fill="#fef3c7"
                    fontSize="13"
                    fontWeight="800"
                    letterSpacing="0.06em"
                  >
                    {c.cylinderLabel}
                  </text>
                </g>
            </svg>
          </button>

          {/* Primary Controls */}
          <div className="flex flex-wrap items-center justify-center gap-2">
            <ToolButton
              variant="primary"
              onClick={handleShakeAndDraw}
              disabled={shaking || (mode === 'custom' && availableEntries.length === 0)}
            >
              <Sparkles className="h-4 w-4" />
              <span>{shaking ? c.shakingBtn : c.shakeBtn}</span>
            </ToolButton>

            <div
              className="inline-flex items-center rounded-[var(--pt-radius-pill)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-0.5"
              role="group"
              aria-label={c.drawCount}
            >
              {[1, 2, 3, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-pressed={drawCount === n}
                  onClick={() => setDrawCount(n)}
                  className={cn(
                    'cursor-pointer rounded-[var(--pt-radius-pill)] px-2.5 py-1 pt-mono text-xs font-semibold transition-colors',
                    drawCount === n
                      ? 'bg-[var(--pt-ink)] text-[var(--pt-surface-elevated)]'
                      : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                  )}
                >
                  ×{n}
                </button>
              ))}
            </div>

            {mode === 'custom' && noRepeat && drawnIds.length > 0 && (
              <ToolButton
                variant="secondary"
                size="sm"
                onClick={() => {
                  cancelPendingShake()
                  setDrawnIds([])
                }}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{c.resetPool}</span>
              </ToolButton>
            )}
          </div>

          {/* Reserved-Height Result / Empty Pool Shelf */}
          <div className="min-h-[64px] w-full max-w-[640px]">
            {mode === 'custom' && availableEntries.length === 0 ? (
              <div className="rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3.5 py-2.5 text-center text-xs text-[var(--pt-ink-soft)]">
                {c.emptyPoolMsg}
              </div>
            ) : latestResults.length > 0 ? (
              <div
                className={cn(
                  'grid gap-2',
                  latestResults.length > 1 ? 'sm:grid-cols-2' : 'grid-cols-1',
                )}
              >
                {latestResults.map((res) => {
                  const matchedTier = FORTUNE_TIERS.find((t) => t.id === res.tier)
                  return (
                    <div
                      key={res.id}
                      className="rounded-xl border border-[var(--pt-accent)] bg-[var(--pt-surface-elevated)] px-3.5 py-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <ToolBadge tone={matchedTier?.tone ?? 'accent'}>
                          {c.stickPrefix} #{String(res.stickNo).padStart(2, '0')}
                        </ToolBadge>
                        <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                          {res.timestamp}
                        </span>
                      </div>
                      <div className="pt-display mt-1.5 text-base font-bold text-[var(--pt-ink)] sm:text-lg">
                        {res.label}
                      </div>
                      {res.detail && (
                        <p className="mt-1 text-xs leading-relaxed text-[var(--pt-ink-soft)]">
                          {res.detail}
                        </p>
                      )}
                    </div>
                  )
                })}
              </div>
            ) : null}
          </div>
        </div>
      </ToolPanel>

      {/* Externalized Operation Hint */}
      <p className="px-1 text-center pt-mono text-xs text-[var(--pt-ink-muted)]">
        {c.clickCylinderHint}
      </p>

      {/* Draw History Log (shown only when populated) */}
      {history.length > 0 && (
        <ToolPanel
          title={c.historyTitle}
          actions={
            <div className="flex items-center gap-1.5">
              <CopyButton value={markdownHistory} label="MD" />
              <ToolButton size="sm" variant="ghost" onClick={handleExportCsv}>
                <Download className="h-3.5 w-3.5" />
                <span>{c.exportCsv}</span>
              </ToolButton>
              <ToolButton
                size="sm"
                variant="ghost"
                onClick={() => {
                  setHistory([])
                  setLatestResults([])
                  setStickPopped(false)
                }}
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{c.clearHistory}</span>
              </ToolButton>
            </div>
          }
        >
          <div className="max-h-64 space-y-1.5 overflow-y-auto pr-1">
            {history.map((item, idx) => (
              <div
                key={item.id}
                className="flex items-start justify-between gap-2 rounded-lg border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                      #{history.length - idx}
                    </span>
                    <span className="pt-mono rounded bg-[var(--pt-surface)] px-1.5 py-0.5 text-[0.75rem] font-semibold text-[var(--pt-accent)]">
                      #{String(item.stickNo).padStart(2, '0')}
                    </span>
                    <span className="truncate font-semibold text-[var(--pt-ink)]">
                      {item.label}
                    </span>
                  </div>
                  {item.detail && (
                    <div className="mt-1 text-xs text-[var(--pt-ink-muted)]">
                      {item.detail}
                    </div>
                  )}
                </div>
                <span className="shrink-0 pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                  {item.timestamp}
                </span>
              </div>
            ))}
          </div>
        </ToolPanel>
      )}
    </div>
  )
}
