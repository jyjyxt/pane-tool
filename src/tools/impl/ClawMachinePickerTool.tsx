import {
  ArrowLeft,
  ArrowRight,
  Download,
  ListOrdered,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Trophy,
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
import { exportTextFile } from '#/tools/random/randomEngine'
import { isTypingTarget } from '#/tools/time/timeFormat'

interface PrizeItem {
  id: string
  label: string
  weight: number
  color: string
  rarity: 'common' | 'rare' | 'epic'
}

interface CapsuleBody {
  id: string
  prizeIndex: number
  label: string
  color: string
  rarity: 'common' | 'rare' | 'epic'
  x: number
  y: number
  homeX: number
  homeY: number
  homeAngle: number
  radius: number
  angle: number
  picked: boolean
}

interface HistoryEntry {
  round: number
  label: string
  rarity: 'common' | 'rare' | 'epic'
  timestamp: string
}

type ClawPhase =
  | 'idle'
  | 'aiming'
  | 'descending'
  | 'grabbing'
  | 'ascending'
  | 'returning'
  | 'dropping'
  | 'recentering'

interface ClawState {
  phase: ClawPhase
  x: number
  y: number
  targetX: number
  targetY: number
  jawAngle: number
  sway: number
  swayVel: number
  grabbedId: string | null
  phaseTimer: number
}

const CAPSULE_COLORS = [
  '#f43f5e',
  '#f59e0b',
  '#10b981',
  '#0ea5e9',
  '#8b5cf6',
  '#ec4899',
  '#14b8a6',
  '#f97316',
  '#6366f1',
  '#84cc16',
]

const CANVAS_W = 680
const CANVAS_H = 420
const RAIL_Y = 44
const FLOOR_Y = 368
const CHUTE_X = 76
const CHUTE_W = 104
const PLAY_LEFT = 148
const PLAY_RIGHT = 626
const PLAY_CENTER_X = Math.round((PLAY_LEFT + PLAY_RIGHT) / 2)

const COPY: Record<
  LocaleId,
  {
    titleHistory: string
    autoGrab: string
    dropHere: string
    moveLeft: string
    moveRight: string
    resetBin: string
    poolBtn: string
    settingsBtn: string
    soundOn: string
    soundOff: string
    removeWinner: string
    manualHint: string
    entriesLabel: string
    entriesHint: string
    presetLunch: string
    presetRaffle: string
    presetTeam: string
    grabsCount: (n: number) => string
    winnerBanner: string
    emptyPool: string
    exportCsv: string
    copyMd: string
    clearHistory: string
    rarityCommon: string
    rarityRare: string
    rarityEpic: string
    colRound: string
    colPrize: string
    colTier: string
    colTime: string
    statusIdle: string
    statusMoving: string
    statusGrabbing: string
    statusReturning: string
    sampleLunch: string
    sampleRaffle: string
    sampleTeam: string
  }
> = {
  en: {
    titleHistory: 'Grab History',
    autoGrab: 'Auto-Aim Grab',
    dropHere: 'Drop Claw Here',
    moveLeft: 'Left',
    moveRight: 'Right',
    resetBin: 'Refill Capsules',
    poolBtn: 'Edit Pool',
    settingsBtn: 'Rules & Odds',
    soundOn: 'Sound On',
    soundOff: 'Muted',
    removeWinner: 'Remove winner after grab',
    manualHint: '← / → = Move Gantry · Space = Drop Claw · Or click Auto-Aim Grab',
    entriesLabel: 'One entry per line (optional weight: Name * 3)',
    entriesHint: 'Weights adjust CSPRNG odds; rarer items get gold/violet capsules',
    presetLunch: 'Lunch',
    presetRaffle: 'Raffle',
    presetTeam: 'Standup',
    grabsCount: (n) => `${n} grabs`,
    winnerBanner: 'Caught in chute',
    emptyPool: 'Add at least 1 prize or refill capsules to play.',
    exportCsv: 'Export CSV',
    copyMd: 'Copy Markdown',
    clearHistory: 'Clear Log',
    rarityCommon: 'Standard',
    rarityRare: 'Rare',
    rarityEpic: 'Jackpot',
    colRound: '#',
    colPrize: 'Caught Prize',
    colTier: 'Capsule',
    colTime: 'Time',
    statusIdle: 'Ready',
    statusMoving: 'Moving…',
    statusGrabbing: 'Grabbing…',
    statusReturning: 'Delivering…',
    sampleLunch:
      'Ramen Bowl * 3\nSushi Bento * 2\nSpicy Tacos * 3\nThai Green Curry * 2\nWood-Fired Pizza * 3\nPoke Bowl * 2\nWagyu Burger * 1\nDim Sum Feast * 1',
    sampleRaffle:
      'Sticker Pack * 6\nCoffee Voucher * 4\nMechanical Keycap * 3\nDesk Mat * 2\nNoise-Canceling Headphones * 1\nMystery Grand Prize * 1',
    sampleTeam: 'Alex\nMaya\nKenji\nSofia\nLiam\nChloe\nNoah\nHana',
  },
  'zh-CN': {
    titleHistory: '抓取历史榜单',
    autoGrab: '自动瞄准抓取',
    dropHere: '当前位置下爪',
    moveLeft: '左移',
    moveRight: '右移',
    resetBin: '补满扭蛋',
    poolBtn: '编辑奖池',
    settingsBtn: '规则与概率',
    soundOn: '音效开启',
    soundOff: '已静音',
    removeWinner: '抓中后从奖池移除（不重复）',
    manualHint: '← / → = 移动天车 · Space = 当前位置下爪 · 或直接点击自动瞄准抓取',
    entriesLabel: '每行一个奖项或名单（支持权重：名称 * 3）',
    entriesHint: '权重越高加密抽中概率越大；低权重稀有项自动装入金/紫稀有扭蛋',
    presetLunch: '午饭决策',
    presetRaffle: '年会抽奖',
    presetTeam: '晨会顺序',
    grabsCount: (n) => `已抓 ${n} 次`,
    winnerBanner: '掉入出货口',
    emptyPool: '请至少输入 1 个奖项或点击「补满扭蛋」重新开始。',
    exportCsv: '导出 CSV',
    copyMd: '复制 Markdown',
    clearHistory: '清空记录',
    rarityCommon: '普通蛋',
    rarityRare: '稀有蛋',
    rarityEpic: '隐藏大奖',
    colRound: '轮次',
    colPrize: '抓中奖项',
    colTier: '扭蛋等级',
    colTime: '时间',
    statusIdle: '待命中',
    statusMoving: '移动天车…',
    statusGrabbing: '下降抓取…',
    statusReturning: '运送出货…',
    sampleLunch:
      '豚骨拉面 * 3\n寿司便当 * 2\n川味麻辣香锅 * 3\n泰式青咖喱 * 2\n窑烤披萨 * 3\n轻食波奇饭 * 2\n和牛汉堡 * 1\n广式早茶 * 1',
    sampleRaffle:
      '定制贴纸包 * 6\n咖啡兑换券 * 4\n客制化键帽 * 3\n大号桌垫 * 2\n降噪耳机 * 1\n终极神秘大奖 * 1',
    sampleTeam: '林晨\n周明\n陈语\n赵阳\n吴桐\n苏晴\n陆远\n夏安',
  },
  ja: {
    titleHistory: '獲得履歴',
    autoGrab: 'オート狙いキャッチ',
    dropHere: 'ここでアーム降下',
    moveLeft: '左へ',
    moveRight: '右へ',
    resetBin: 'カプセル補充',
    poolBtn: '景品編集',
    settingsBtn: 'ルール・確率',
    soundOn: '効果音 ON',
    soundOff: 'ミュート',
    removeWinner: '獲得後にプールから除外',
    manualHint: '← / → = クレーン移動 · Space = アーム降下 · またはオート狙いキャッチ',
    entriesLabel: '1行に1件（重み指定可：景品名 * 3）',
    entriesHint: '重みで暗号乱数の確率を調整。希少項目はゴールド／パープルカプセルになります',
    presetLunch: 'ランチ',
    presetRaffle: 'イベント',
    presetTeam: '発表順',
    grabsCount: (n) => `${n} 回`,
    winnerBanner: '取り出し口へドロップ',
    emptyPool: '景品を1件以上入力するか、カプセルを補充してください。',
    exportCsv: 'CSV 書き出し',
    copyMd: 'Markdown コピー',
    clearHistory: '履歴クリア',
    rarityCommon: '通常',
    rarityRare: 'レア',
    rarityEpic: '特賞',
    colRound: '回',
    colPrize: '獲得景品',
    colTier: 'カプセル',
    colTime: '時刻',
    statusIdle: '待機中',
    statusMoving: '移動中…',
    statusGrabbing: 'キャッチ中…',
    statusReturning: '搬送中…',
    sampleLunch:
      'ラーメン * 3\nお寿司セット * 2\nタコス * 3\nグリーンカレー * 2\n石窯ピザ * 3\nポキボウル * 2\n和牛バーガー * 1\n飲茶コース * 1',
    sampleRaffle:
      'ステッカーパック * 6\nコーヒーチケット * 4\nカスタムキーキャップ * 3\nデスクマット * 2\nノイキャンヘッドホン * 1\nシークレット特賞 * 1',
    sampleTeam: '佐藤\n鈴木\n高橋\n田中\n伊藤\n渡辺\n山本\n中村',
  },
}

function cryptoRandomFloat(): number {
  const buf = new Uint32Array(1)
  crypto.getRandomValues(buf)
  return buf[0] / 0x100000000
}

function parsePrizeText(raw: string): PrizeItem[] {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)

  const parsed = lines.map((line, idx) => {
    const match = line.match(/^(.*?)\s*[*×:]\s*(\d+(?:\.\d+)?)$/)
    const label = match ? match[1].trim() : line
    const weight = match ? Math.max(0.1, Number(match[2])) : 1
    return {
      id: `prize-${idx}-${label}`,
      label: label || `#${idx + 1}`,
      weight,
      color: CAPSULE_COLORS[idx % CAPSULE_COLORS.length],
    }
  })

  const maxWeight = Math.max(1, ...parsed.map((p) => p.weight))
  const minWeight = Math.min(...parsed.map((p) => p.weight))
  const hasSpread = maxWeight > minWeight

  return parsed.map((item) => {
    let rarity: 'common' | 'rare' | 'epic' = 'common'
    if (hasSpread) {
      const ratio = item.weight / maxWeight
      if (ratio <= 0.34) rarity = 'epic'
      else if (ratio <= 0.67) rarity = 'rare'
    }
    return {
      ...item,
      rarity,
      color: rarity === 'epic' ? '#f59e0b' : rarity === 'rare' ? '#8b5cf6' : item.color,
    }
  })
}

function layoutCapsules(prizes: PrizeItem[]): CapsuleBody[] {
  if (prizes.length === 0) return []
  const count = Math.min(24, Math.max(prizes.length, Math.min(18, prizes.length * 2)))
  const capsules: CapsuleBody[] = []
  const cols = 6
  const usableW = PLAY_RIGHT - PLAY_LEFT - 44
  const stepX = usableW / Math.max(1, cols - 1)

  for (let i = 0; i < count; i++) {
    const prizeIndex = i % prizes.length
    const prize = prizes[prizeIndex]
    const row = Math.floor(i / cols)
    const col = i % cols
    const jitterX = (cryptoRandomFloat() - 0.5) * 16
    const offsetRow = row % 2 === 1 ? stepX * 0.38 : 0
    const x = Math.min(PLAY_RIGHT - 28, Math.max(PLAY_LEFT + 28, PLAY_LEFT + 24 + col * stepX + offsetRow + jitterX))
    const y = Math.max(185, FLOOR_Y - 24 - row * 40 - cryptoRandomFloat() * 6)
    const angle = (cryptoRandomFloat() - 0.5) * 0.9
    capsules.push({
      id: `cap-${i}-${prize.id}`,
      prizeIndex,
      label: prize.label,
      color: prize.color,
      rarity: prize.rarity,
      x,
      y,
      homeX: x,
      homeY: y,
      homeAngle: angle,
      radius: 23,
      angle,
      picked: false,
    })
  }
  return capsules
}

function playArcadeTone(
  ctxRef: React.MutableRefObject<AudioContext | null>,
  freq: number,
  duration: number,
  type: OscillatorType = 'triangle',
  gainPeak = 0.08,
) {
  try {
    if (!ctxRef.current) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      if (!AudioCtx) return
      ctxRef.current = new AudioCtx()
    }
    const ctx = ctxRef.current
    if (ctx.state === 'suspended') {
      void ctx.resume()
    }
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, ctx.currentTime)
    gain.gain.setValueAtTime(0.0001, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(gainPeak, ctx.currentTime + 0.015)
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + duration + 0.02)
  } catch {
    // ignore audio errors
  }
}

export function ClawMachinePickerTool() {
  const t = useLocalizedCopy(COPY)
  const [rawInput, setRawInput] = useState(t.sampleLunch)
  const [removeWinner, setRemoveWinner] = useState(false)
  const [soundEnabled, setSoundEnabled] = useState(true)
  const [showPool, setShowPool] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const [removedIds, setRemovedIds] = useState<Set<string>>(() => new Set())
  const [history, setHistory] = useState<HistoryEntry[]>([])
  const [latestWinner, setLatestWinner] = useState<HistoryEntry | null>(null)
  const [phaseUi, setPhaseUi] = useState<ClawPhase>('idle')

  const allPrizes = useMemo(() => parsePrizeText(rawInput), [rawInput])
  const activePrizes = useMemo(
    () => allPrizes.filter((p) => !removedIds.has(p.id)),
    [allPrizes, removedIds],
  )
  const totalWeight = useMemo(
    () => activePrizes.reduce((acc, p) => acc + p.weight, 0),
    [activePrizes],
  )

  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const audioRef = useRef<AudioContext | null>(null)
  const capsulesRef = useRef<CapsuleBody[]>([])
  const clawRef = useRef<ClawState>({
    phase: 'idle',
    x: 370,
    y: RAIL_Y + 42,
    targetX: 370,
    targetY: FLOOR_Y - 30,
    jawAngle: 0.48,
    sway: 0,
    swayVel: 0,
    grabbedId: null,
    phaseTimer: 0,
  })
  const soundEnabledRef = useRef(soundEnabled)
  const removeWinnerRef = useRef(removeWinner)
  const activePrizesRef = useRef(activePrizes)

  useEffect(() => {
    soundEnabledRef.current = soundEnabled
  }, [soundEnabled])
  useEffect(() => {
    removeWinnerRef.current = removeWinner
  }, [removeWinner])
  useEffect(() => {
    activePrizesRef.current = activePrizes
    capsulesRef.current = layoutCapsules(activePrizes)
  }, [activePrizes])

  const pickWeightedCapsule = useCallback((preferX?: number): CapsuleBody | null => {
    const available = capsulesRef.current.filter((c) => !c.picked)
    if (available.length === 0) return null
    if (preferX !== undefined) {
      let best = available[0]
      let bestDist = Infinity
      for (const c of available) {
        const d = Math.abs(c.x - preferX) + (FLOOR_Y - c.y) * 0.12
        if (d < bestDist) {
          bestDist = d
          best = c
        }
      }
      return best
    }
    const prizes = activePrizesRef.current
    if (prizes.length === 0) return null
    const sum = prizes.reduce((acc, p) => acc + p.weight, 0)
    let r = cryptoRandomFloat() * sum
    let chosenIdx = prizes.length - 1
    for (let i = 0; i < prizes.length; i++) {
      r -= prizes[i].weight
      if (r < 0) {
        chosenIdx = i
        break
      }
    }
    const chosenPrize = prizes[chosenIdx]
    const matching = available.filter((c) => c.prizeIndex === chosenIdx)
    if (matching.length > 0) {
      return matching[Math.floor(cryptoRandomFloat() * matching.length)]
    }
    const fallback = available[Math.floor(cryptoRandomFloat() * available.length)]
    fallback.prizeIndex = chosenIdx
    fallback.label = chosenPrize.label
    fallback.color = chosenPrize.color
    fallback.rarity = chosenPrize.rarity
    return fallback
  }, [])

  const startGrab = useCallback(
    (autoAim: boolean) => {
      const claw = clawRef.current
      if (claw.phase !== 'idle') return
      if (activePrizesRef.current.length === 0) return
      if (capsulesRef.current.every((c) => c.picked)) {
        capsulesRef.current = layoutCapsules(activePrizesRef.current)
      }

      if (!autoAim) {
        claw.x = Math.min(PLAY_RIGHT - 20, Math.max(PLAY_LEFT + 20, claw.x))
      }

      const target = pickWeightedCapsule(autoAim ? undefined : claw.x)
      if (!target) return

      claw.grabbedId = target.id
      claw.targetX = autoAim
        ? target.x
        : Math.min(PLAY_RIGHT - 20, Math.max(PLAY_LEFT + 20, claw.x))
      claw.targetY = Math.min(FLOOR_Y - 26, target.y - 6)
      claw.phase = autoAim ? 'aiming' : 'descending'
      claw.phaseTimer = 0
      setPhaseUi(claw.phase)

      if (soundEnabledRef.current) {
        playArcadeTone(audioRef, autoAim ? 440 : 330, 0.12, 'square', 0.05)
      }
    },
    [pickWeightedCapsule],
  )

  const nudgeClaw = useCallback((delta: number) => {
    const claw = clawRef.current
    if (claw.phase !== 'idle') return
    claw.x = Math.min(PLAY_RIGHT - 20, Math.max(PLAY_LEFT + 20, claw.x + delta))
    claw.swayVel += delta > 0 ? -0.05 : 0.05
    if (soundEnabledRef.current) {
      playArcadeTone(audioRef, 260, 0.05, 'triangle', 0.03)
    }
  }, [])

  const handleRefill = useCallback(() => {
    setRemovedIds(new Set())
    setLatestWinner(null)
    clawRef.current.phase = 'idle'
    clawRef.current.grabbedId = null
    clawRef.current.x = PLAY_CENTER_X
    clawRef.current.targetX = PLAY_CENTER_X
    clawRef.current.y = RAIL_Y + 42
    clawRef.current.jawAngle = 0.48
    clawRef.current.sway = 0
    clawRef.current.swayVel = 0
    setPhaseUi('idle')
    capsulesRef.current = layoutCapsules(allPrizes)
  }, [allPrizes])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target) || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === 'ArrowLeft') {
        e.preventDefault()
        nudgeClaw(-28)
      } else if (e.key === 'ArrowRight') {
        e.preventDefault()
        nudgeClaw(28)
      } else if (e.key === ' ') {
        e.preventDefault()
        startGrab(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [nudgeClaw, startGrab])

  useEffect(() => {
    let rafId = 0
    let lastTs = performance.now()

    const render = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000)
      lastTs = now
      const claw = clawRef.current
      const capsules = capsulesRef.current

      // Pendulum sway spring
      const spring = -18 * claw.sway - 4.2 * claw.swayVel
      claw.swayVel += spring * dt
      claw.sway += claw.swayVel * dt

      const grabbed = claw.grabbedId
        ? capsules.find((c) => c.id === claw.grabbedId) ?? null
        : null

      if (claw.phase === 'aiming') {
        const dx = claw.targetX - claw.x
        const speed = 290 * dt
        if (Math.abs(dx) <= speed) {
          claw.x = claw.targetX
          claw.phase = 'descending'
          setPhaseUi('descending')
        } else {
          const dir = Math.sign(dx)
          claw.x += dir * speed
          claw.swayVel -= dir * 0.45 * dt
        }
      } else if (claw.phase === 'descending') {
        const speed = 240 * dt
        claw.jawAngle = Math.min(0.68, claw.jawAngle + dt * 1.4)
        if (claw.y + speed >= claw.targetY) {
          claw.y = claw.targetY
          claw.phase = 'grabbing'
          claw.phaseTimer = 0
          setPhaseUi('grabbing')
          if (soundEnabledRef.current) {
            playArcadeTone(audioRef, 520, 0.14, 'triangle', 0.06)
          }
        } else {
          claw.y += speed
        }
      } else if (claw.phase === 'grabbing') {
        claw.phaseTimer += dt
        claw.jawAngle = Math.max(0.16, claw.jawAngle - dt * 1.8)
        if (claw.phaseTimer >= 0.34) {
          claw.phase = 'ascending'
          setPhaseUi('ascending')
        }
      } else if (claw.phase === 'ascending') {
        const speed = 210 * dt
        if (claw.y - speed <= RAIL_Y + 42) {
          claw.y = RAIL_Y + 42
          claw.phase = 'returning'
          setPhaseUi('returning')
        } else {
          claw.y -= speed
        }
        if (grabbed) {
          grabbed.x = claw.x + Math.sin(claw.sway) * 18
          grabbed.y = claw.y + 34
        }
      } else if (claw.phase === 'returning') {
        const destX = CHUTE_X
        const dx = destX - claw.x
        const speed = 260 * dt
        if (Math.abs(dx) <= speed) {
          claw.x = destX
          claw.phase = 'dropping'
          claw.phaseTimer = 0
          setPhaseUi('dropping')
          if (soundEnabledRef.current) {
            playArcadeTone(audioRef, 659, 0.11, 'triangle', 0.07)
            window.setTimeout(() => playArcadeTone(audioRef, 880, 0.18, 'triangle', 0.08), 110)
          }
        } else {
          const dir = Math.sign(dx)
          claw.x += dir * speed
          claw.swayVel -= dir * 0.4 * dt
        }
        if (grabbed) {
          grabbed.x = claw.x + Math.sin(claw.sway) * 18
          grabbed.y = claw.y + 34
        }
      } else if (claw.phase === 'dropping') {
        claw.phaseTimer += dt
        claw.jawAngle = Math.min(0.62, claw.jawAngle + dt * 2.2)
        if (grabbed) {
          grabbed.y += 460 * dt
          grabbed.angle += 3.5 * dt
        }
        if (claw.phaseTimer >= 0.48) {
          if (grabbed) {
            const prize = activePrizesRef.current[grabbed.prizeIndex]
            const entry: HistoryEntry = {
              round: Date.now(),
              label: grabbed.label,
              rarity: grabbed.rarity,
              timestamp: new Date().toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
              }),
            }
            setLatestWinner(entry)
            setHistory((prev) => [{ ...entry, round: prev.length + 1 }, ...prev])
            if (removeWinnerRef.current && prize) {
              grabbed.picked = true
              setRemovedIds((prev) => {
                const next = new Set(prev)
                next.add(prize.id)
                return next
              })
            } else {
              // Respawn capsule back in bin so non-removal mode never depletes odds
              grabbed.x = grabbed.homeX
              grabbed.y = grabbed.homeY
              grabbed.angle = grabbed.homeAngle
              grabbed.picked = false
            }
          }
          claw.grabbedId = null
          claw.targetX = PLAY_CENTER_X
          claw.phase = 'recentering'
          setPhaseUi('recentering')
        }
      } else if (claw.phase === 'recentering') {
        const dx = claw.targetX - claw.x
        const speed = 320 * dt
        claw.jawAngle = Math.max(0.48, claw.jawAngle - dt * 1.2)
        if (Math.abs(dx) <= speed) {
          claw.x = claw.targetX
          claw.jawAngle = 0.48
          claw.phase = 'idle'
          setPhaseUi('idle')
        } else {
          const dir = Math.sign(dx)
          claw.x += dir * speed
          claw.swayVel -= dir * 0.35 * dt
        }
      }

      // Draw cabinet
      const canvas = canvasRef.current
      if (canvas) {
        const ctx = canvas.getContext('2d')
        if (ctx) {
          const dpr = window.devicePixelRatio || 1
          if (canvas.width !== CANVAS_W * dpr || canvas.height !== CANVAS_H * dpr) {
            canvas.width = CANVAS_W * dpr
            canvas.height = CANVAS_H * dpr
          }
          ctx.save()
          ctx.scale(dpr, dpr)

          // Cabinet interior background
          const bgGrad = ctx.createLinearGradient(0, 0, 0, CANVAS_H)
          bgGrad.addColorStop(0, '#131622')
          bgGrad.addColorStop(1, '#1d2233')
          ctx.fillStyle = bgGrad
          ctx.fillRect(0, 0, CANVAS_W, CANVAS_H)

          // Subtle arcade grid
          ctx.strokeStyle = 'rgba(255,255,255,0.05)'
          ctx.lineWidth = 1
          for (let gx = 20; gx < CANVAS_W; gx += 34) {
            ctx.beginPath()
            ctx.moveTo(gx, 0)
            ctx.lineTo(gx, CANVAS_H)
            ctx.stroke()
          }
          for (let gy = 20; gy < CANVAS_H; gy += 34) {
            ctx.beginPath()
            ctx.moveTo(0, gy)
            ctx.lineTo(CANVAS_W, gy)
            ctx.stroke()
          }

          // Top marquee bar
          ctx.fillStyle = '#0c0f18'
          ctx.fillRect(0, 0, CANVAS_W, 34)
          ctx.strokeStyle = 'rgba(245,50,111,0.55)'
          ctx.lineWidth = 2
          ctx.beginPath()
          ctx.moveTo(0, 34)
          ctx.lineTo(CANVAS_W, 34)
          ctx.stroke()

          // Rail track
          ctx.fillStyle = '#2d3448'
          ctx.fillRect(24, RAIL_Y - 5, CANVAS_W - 48, 10)
          ctx.fillStyle = '#64748b'
          ctx.fillRect(24, RAIL_Y - 1, CANVAS_W - 48, 2)

          // Prize chute zone on left
          ctx.fillStyle = 'rgba(15, 23, 42, 0.85)'
          ctx.fillRect(24, 240, CHUTE_W, FLOOR_Y - 240)
          ctx.strokeStyle = '#f59e0b'
          ctx.lineWidth = 2
          ctx.strokeRect(24, 240, CHUTE_W, FLOOR_Y - 240)

          ctx.fillStyle = '#fbbf24'
          ctx.font = '700 11px ui-monospace, SFMono-Regular, Menlo, monospace'
          ctx.textAlign = 'center'
          ctx.fillText('PRIZE CHUTE', 24 + CHUTE_W / 2, 260)

          // Glass divider between chute and bin
          ctx.fillStyle = 'rgba(148, 163, 184, 0.25)'
          ctx.fillRect(24 + CHUTE_W, 238, 8, FLOOR_Y - 238)

          // Floor deck
          ctx.fillStyle = '#0f131f'
          ctx.fillRect(0, FLOOR_Y, CANVAS_W, CANVAS_H - FLOOR_Y)
          ctx.strokeStyle = 'rgba(255,255,255,0.14)'
          ctx.beginPath()
          ctx.moveTo(0, FLOOR_Y)
          ctx.lineTo(CANVAS_W, FLOOR_Y)
          ctx.stroke()

          // Draw capsules (non-grabbed first, then grabbed)
          const drawCapsule = (c: CapsuleBody) => {
            if (c.picked) return
            ctx.save()
            ctx.translate(c.x, c.y)
            ctx.rotate(c.angle)

            // Shadow
            ctx.fillStyle = 'rgba(0,0,0,0.28)'
            ctx.beginPath()
            ctx.arc(2, 4, c.radius, 0, Math.PI * 2)
            ctx.fill()

            // Lower opaque half
            ctx.fillStyle = c.color
            ctx.beginPath()
            ctx.arc(0, 0, c.radius, 0, Math.PI)
            ctx.fill()

            // Upper frosted white half
            ctx.fillStyle = 'rgba(248,250,252,0.92)'
            ctx.beginPath()
            ctx.arc(0, 0, c.radius, Math.PI, Math.PI * 2)
            ctx.fill()

            // Center seam ring
            ctx.strokeStyle = '#1e293b'
            ctx.lineWidth = 2
            ctx.beginPath()
            ctx.moveTo(-c.radius, 0)
            ctx.lineTo(c.radius, 0)
            ctx.stroke()

            // Outer rim (gold shimmer for epic)
            ctx.strokeStyle =
              c.rarity === 'epic'
                ? '#fde047'
                : c.rarity === 'rare'
                  ? '#c4b5fd'
                  : 'rgba(15,23,42,0.75)'
            ctx.lineWidth = c.rarity === 'common' ? 1.5 : 2.5
            ctx.beginPath()
            ctx.arc(0, 0, c.radius, 0, Math.PI * 2)
            ctx.stroke()

            // Specular highlight
            ctx.fillStyle = 'rgba(255,255,255,0.55)'
            ctx.beginPath()
            ctx.ellipse(-7, -9, 6, 3.5, -0.45, 0, Math.PI * 2)
            ctx.fill()

            // Short label tag
            ctx.rotate(-c.angle)
            ctx.fillStyle = '#0f172a'
            ctx.font = '700 10px sans-serif'
            ctx.textAlign = 'center'
            const shortLabel = c.label.length > 7 ? `${c.label.slice(0, 6)}…` : c.label
            ctx.fillText(shortLabel, 0, -4)
            ctx.restore()
          }

          for (const c of capsules) {
            if (c.id !== claw.grabbedId) drawCapsule(c)
          }

          // Vertical aim laser guide when idle
          if (claw.phase === 'idle') {
            ctx.save()
            ctx.setLineDash([4, 5])
            ctx.strokeStyle = 'rgba(245, 50, 111, 0.42)'
            ctx.lineWidth = 1.5
            ctx.beginPath()
            ctx.moveTo(claw.x, claw.y + 24)
            ctx.lineTo(claw.x, FLOOR_Y)
            ctx.stroke()
            ctx.restore()
          }

          // Gantry trolley
          ctx.fillStyle = '#f5326f'
          ctx.beginPath()
          ctx.roundRect(claw.x - 22, RAIL_Y - 12, 44, 24, 6)
          ctx.fill()
          ctx.fillStyle = '#ffffff'
          ctx.fillRect(claw.x - 10, RAIL_Y - 4, 20, 8)

          // Cable
          ctx.strokeStyle = '#cbd5e1'
          ctx.lineWidth = 2.5
          ctx.beginPath()
          ctx.moveTo(claw.x, RAIL_Y + 12)
          ctx.lineTo(claw.x + Math.sin(claw.sway) * 14, claw.y)
          ctx.stroke()

          // Draw grabbed capsule right inside the jaws
          if (grabbed && (claw.phase === 'ascending' || claw.phase === 'returning' || claw.phase === 'dropping')) {
            drawCapsule(grabbed)
          }

          // Claw head + prongs
          ctx.save()
          ctx.translate(claw.x + Math.sin(claw.sway) * 14, claw.y)
          ctx.rotate(claw.sway)

          // Hub
          ctx.fillStyle = '#e2e8f0'
          ctx.beginPath()
          ctx.arc(0, 0, 10, 0, Math.PI * 2)
          ctx.fill()
          ctx.strokeStyle = '#334155'
          ctx.lineWidth = 2
          ctx.stroke()

          // Left & right prongs
          for (const side of [-1, 1]) {
            ctx.save()
            ctx.rotate(side * claw.jawAngle)
            ctx.strokeStyle = '#e2e8f0'
            ctx.lineWidth = 4
            ctx.lineCap = 'round'
            ctx.lineJoin = 'round'
            ctx.beginPath()
            ctx.moveTo(0, 6)
            ctx.lineTo(side * 16, 22)
            ctx.lineTo(side * 8, 40)
            ctx.stroke()
            ctx.restore()
          }
          ctx.restore()

          ctx.restore()
        }
      }

      rafId = requestAnimationFrame(render)
    }

    rafId = requestAnimationFrame(render)
    return () => cancelAnimationFrame(rafId)
  }, [])

  const markdownHistory = useMemo(() => {
    if (history.length === 0) return ''
    const header = `| ${t.colRound} | ${t.colPrize} | ${t.colTier} | ${t.colTime} |\n| --- | --- | --- | --- |`
    const rows = history.map((h) => `| #${h.round} | ${h.label} | ${h.rarity} | ${h.timestamp} |`)
    return [header, ...rows].join('\n')
  }, [history, t])

  const exportCsv = () => {
    if (history.length === 0) return
    const lines = [
      'Round,Prize,Tier,Timestamp',
      ...history.map((h) => `${h.round},"${h.label.replaceAll('"', '""')}",${h.rarity},${h.timestamp}`),
    ]
    exportTextFile('claw-machine-winners.csv', `\uFEFF${lines.join('\n')}`, 'text/csv;charset=utf-8')
  }

  const statusText =
    phaseUi === 'idle'
      ? t.statusIdle
      : phaseUi === 'aiming' || phaseUi === 'recentering'
        ? t.statusMoving
        : phaseUi === 'descending' || phaseUi === 'grabbing'
          ? t.statusGrabbing
          : t.statusReturning

  const rarityLabel = (rarity: 'common' | 'rare' | 'epic') =>
    rarity === 'epic' ? t.rarityEpic : rarity === 'rare' ? t.rarityRare : t.rarityCommon

  return (
    <div className="flex flex-1 flex-col gap-3">
      {/* Primary Arcade Cabinet Stage */}
      <ToolPanel className="lg:flex lg:min-h-[calc(100svh-12.5rem)] lg:flex-col">
        {/* Single-Row Studio Control Bar */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] pb-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="inline-flex items-center rounded-[var(--pt-radius-pill)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-0.5">
              {(
                [
                  [t.presetLunch, t.sampleLunch],
                  [t.presetRaffle, t.sampleRaffle],
                  [t.presetTeam, t.sampleTeam],
                ] as const
              ).map(([label, sample]) => {
                const active = rawInput.trim() === sample.trim()
                return (
                  <button
                    key={label}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setRawInput(sample)
                      setRemovedIds(new Set())
                    }}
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
                {activePrizes.length}/{allPrizes.length}
              </span>
            </ToolBadge>
            {history.length > 0 && (
              <ToolBadge tone="neutral">
                <span className="pt-mono tabular-nums">{t.grabsCount(history.length)}</span>
              </ToolBadge>
            )}
            <ToolBadge tone={phaseUi === 'idle' ? 'neutral' : 'accent'}>{statusText}</ToolBadge>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <ToolButton
              variant={showPool ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => {
                setShowPool((v) => !v)
                setShowSettings(false)
              }}
            >
              <ListOrdered className="h-3.5 w-3.5" />
              <span>{t.poolBtn}</span>
            </ToolButton>
            <ToolButton
              variant={showSettings ? 'primary' : 'ghost'}
              size="sm"
              onClick={() => {
                setShowSettings((v) => !v)
                setShowPool(false)
              }}
              aria-label={t.settingsBtn}
              title={t.settingsBtn}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
            </ToolButton>
            <ToolButton
              variant="ghost"
              size="sm"
              onClick={() => setSoundEnabled((prev) => !prev)}
              aria-label={soundEnabled ? t.soundOn : t.soundOff}
              title={soundEnabled ? t.soundOn : t.soundOff}
            >
              {soundEnabled ? (
                <Volume2 className="h-3.5 w-3.5" />
              ) : (
                <VolumeX className="h-3.5 w-3.5" />
              )}
            </ToolButton>
            <ToolButton
              variant="ghost"
              size="sm"
              onClick={handleRefill}
              aria-label={t.resetBin}
              title={t.resetBin}
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </ToolButton>
          </div>
        </div>

        {/* Collapsible Rules & Odds Settings Tray */}
        {showSettings && (
          <div className="mb-3 space-y-2.5 rounded-[var(--pt-radius-card)] border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-3">
            <ToolToggle
              checked={removeWinner}
              onChange={setRemoveWinner}
              label={t.removeWinner}
            />
            <div className="flex flex-wrap gap-1.5">
              {activePrizes.slice(0, 14).map((p) => (
                <span
                  key={p.id}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface)] px-2.5 py-0.5 text-xs text-[var(--pt-ink)]"
                >
                  <span
                    className="inline-block h-2 w-2 rounded-full"
                    style={{ backgroundColor: p.color }}
                  />
                  <span>{p.label}</span>
                  <span className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                    {((p.weight / Math.max(0.001, totalWeight)) * 100).toFixed(0)}%
                  </span>
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Collapsible Prize Pool Drawer */}
        {showPool && (
          <div className="mb-3 space-y-2.5 rounded-[var(--pt-radius-card)] border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-3">
            <ToolField label={t.entriesLabel} hint={t.entriesHint}>
              <ToolTextarea
                rows={7}
                value={rawInput}
                onChange={(e) => {
                  setRawInput(e.target.value)
                  setRemovedIds(new Set())
                }}
                className="pt-mono text-xs"
              />
            </ToolField>
            <ToolToggle
              checked={removeWinner}
              onChange={setRemoveWinner}
              label={t.removeWinner}
            />
          </div>
        )}

        {/* Centerpiece: Arcade Cabinet Canvas + Winner Band + Controls */}
        <div className="flex flex-col items-center gap-3 py-1 lg:my-auto">
          <div className="w-full max-w-[min(700px,calc((100svh-25rem)*1.619))] overflow-hidden rounded-[var(--pt-radius-card)] border border-[var(--pt-border)] bg-[#0f131f]">
            <canvas
              ref={canvasRef}
              className="block h-auto w-full select-none"
              style={{ aspectRatio: `${CANVAS_W} / ${CANVAS_H}` }}
            />
          </div>

          {/* Reserved Winner / Empty Status Band (zero CLS) */}
          <div className="flex min-h-[38px] flex-wrap items-center justify-center gap-2 text-center">
            {latestWinner ? (
              <div className="flex flex-wrap items-center gap-2 rounded-[var(--pt-radius-card)] border border-[var(--pt-accent)] bg-[var(--pt-surface-alt)] px-3.5 py-1.5">
                <Trophy className="h-4 w-4 text-[var(--pt-accent)]" />
                <span className="text-xs font-semibold text-[var(--pt-ink-muted)]">
                  {t.winnerBanner}
                </span>
                <span className="text-sm font-bold text-[var(--pt-ink)]">
                  {latestWinner.label}
                </span>
                <ToolBadge
                  tone={
                    latestWinner.rarity === 'epic'
                      ? 'accent'
                      : latestWinner.rarity === 'rare'
                        ? 'accent2'
                        : 'neutral'
                  }
                >
                  {rarityLabel(latestWinner.rarity)}
                </ToolBadge>
              </div>
            ) : activePrizes.length === 0 ? (
              <span className="text-xs font-medium text-[var(--pt-danger)]">{t.emptyPool}</span>
            ) : null}
          </div>

          {/* Primary Arcade Controls */}
          <div className="flex flex-wrap items-center justify-center gap-2">
            <ToolButton
              variant="secondary"
              size="sm"
              onClick={() => nudgeClaw(-36)}
              disabled={phaseUi !== 'idle'}
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>{t.moveLeft}</span>
            </ToolButton>
            <ToolButton
              variant="primary"
              onClick={() => startGrab(true)}
              disabled={phaseUi !== 'idle' || activePrizes.length === 0}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{t.autoGrab}</span>
            </ToolButton>
            <ToolButton
              variant="secondary"
              onClick={() => startGrab(false)}
              disabled={phaseUi !== 'idle' || activePrizes.length === 0}
            >
              <span>{t.dropHere}</span>
            </ToolButton>
            <ToolButton
              variant="secondary"
              size="sm"
              onClick={() => nudgeClaw(36)}
              disabled={phaseUi !== 'idle'}
            >
              <span>{t.moveRight}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </ToolButton>
          </div>
        </div>
      </ToolPanel>

      {/* Externalized Keyboard / Aim Hint */}
      <p className="px-1 text-center pt-mono text-xs text-[var(--pt-ink-muted)]">
        {t.manualHint}
      </p>

      {/* Grab History (rendered only once a capsule is caught) */}
      {history.length > 0 && (
        <ToolPanel
          title={t.titleHistory}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <CopyButton value={markdownHistory} label={t.copyMd} />
              <ToolButton variant="ghost" size="sm" onClick={exportCsv}>
                <Download className="h-3.5 w-3.5" />
                <span>{t.exportCsv}</span>
              </ToolButton>
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => {
                  setHistory([])
                  setLatestWinner(null)
                }}
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{t.clearHistory}</span>
              </ToolButton>
            </div>
          }
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--pt-border)] text-[var(--pt-ink-muted)]">
                  <th className="py-2 pr-3 font-semibold">{t.colRound}</th>
                  <th className="py-2 pr-3 font-semibold">{t.colPrize}</th>
                  <th className="py-2 pr-3 font-semibold">{t.colTier}</th>
                  <th className="py-2 font-semibold">{t.colTime}</th>
                </tr>
              </thead>
              <tbody>
                {history.map((item) => (
                  <tr
                    key={`${item.round}-${item.timestamp}`}
                    className="border-b border-[var(--pt-border-subtle)]"
                  >
                    <td className="py-2 pr-3 pt-mono text-[var(--pt-ink-muted)]">#{item.round}</td>
                    <td className="py-2 pr-3 font-semibold text-[var(--pt-ink)]">{item.label}</td>
                    <td className="py-2 pr-3">
                      <ToolBadge
                        tone={
                          item.rarity === 'epic'
                            ? 'accent'
                            : item.rarity === 'rare'
                              ? 'accent2'
                              : 'neutral'
                        }
                      >
                        {rarityLabel(item.rarity)}
                      </ToolBadge>
                    </td>
                    <td className="py-2 pt-mono text-[var(--pt-ink-muted)]">{item.timestamp}</td>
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
