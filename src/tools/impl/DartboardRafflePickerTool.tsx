import {
  Crosshair,
  Download,
  History,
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

type BoardMode = 'raffle' | 'classic'

interface RaffleEntry {
  id: string
  label: string
  weight: number
  color: string
}

interface DartHit {
  id: number
  mode: BoardMode
  label: string
  detail: string
  points: number
  ring: 'inner-bull' | 'outer-bull' | 'treble' | 'double' | 'single' | 'wedge'
  x: number
  y: number
  color: string
  timestamp: string
}

const CLASSIC_SECTORS = [
  20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5,
] as const

const WEDGE_PALETTE = [
  '#E63946',
  '#2A9D8F',
  '#E9C46A',
  '#457B9D',
  '#F4A261',
  '#8338EC',
  '#3A86FF',
  '#FF006E',
  '#06D6A0',
  '#FB8500',
  '#118AB2',
  '#EF476F',
] as const

function csprngFloat(): number {
  const buf = new Uint32Array(1)
  crypto.getRandomValues(buf)
  return buf[0] / 4294967296
}

function csprngInt(maxExclusive: number): number {
  if (maxExclusive <= 1) return 0
  const maxUint = 0xffffffff
  const limit = maxUint - (maxUint % maxExclusive)
  const buf = new Uint32Array(1)
  let r = 0
  do {
    crypto.getRandomValues(buf)
    r = buf[0]
  } while (r >= limit)
  return r % maxExclusive
}

function parseEntries(raw: string): RaffleEntry[] {
  const lines = raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)

  return lines.map((line, index) => {
    const match = line.match(/^(.*?)\s*(?:[*×:]\s*(\d+(?:\.\d+)?))$/)
    let label = line
    let weight = 1
    if (match && match[1].trim()) {
      label = match[1].trim()
      const parsed = Number.parseFloat(match[2])
      if (Number.isFinite(parsed) && parsed > 0) {
        weight = Math.min(100, Math.max(0.1, parsed))
      }
    }
    return {
      id: `${index}-${label}`,
      label,
      weight,
      color: WEDGE_PALETTE[index % WEDGE_PALETTE.length],
    }
  })
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  }
}

function describeArcSlice(
  cx: number,
  cy: number,
  innerR: number,
  outerR: number,
  startDeg: number,
  endDeg: number,
): string {
  const largeArc = endDeg - startDeg > 180 ? 1 : 0
  const outerStart = polarToCartesian(cx, cy, outerR, startDeg)
  const outerEnd = polarToCartesian(cx, cy, outerR, endDeg)
  const innerEnd = polarToCartesian(cx, cy, innerR, endDeg)
  const innerStart = polarToCartesian(cx, cy, innerR, startDeg)

  return [
    `M ${outerStart.x.toFixed(2)} ${outerStart.y.toFixed(2)}`,
    `A ${outerR} ${outerR} 0 ${largeArc} 1 ${outerEnd.x.toFixed(2)} ${outerEnd.y.toFixed(2)}`,
    `L ${innerEnd.x.toFixed(2)} ${innerEnd.y.toFixed(2)}`,
    `A ${innerR} ${innerR} 0 ${largeArc} 0 ${innerStart.x.toFixed(2)} ${innerStart.y.toFixed(2)}`,
    'Z',
  ].join(' ')
}

function playDartSound(
  audioCtxRef: React.MutableRefObject<AudioContext | null>,
  isBullseye: boolean,
) {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return
    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioCtx()
    }
    const ctx = audioCtxRef.current
    if (ctx.state === 'suspended') {
      void ctx.resume()
    }
    const now = ctx.currentTime

    // Crisp sisal board thud
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(160, now)
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.08)
    gain.gain.setValueAtTime(0.24, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 0.09)

    if (isBullseye) {
      const notes = [587.33, 880, 1174.66]
      notes.forEach((freq, idx) => {
        const chime = ctx.createOscillator()
        const chimeGain = ctx.createGain()
        chime.type = 'sine'
        chime.frequency.setValueAtTime(freq, now + 0.05 + idx * 0.06)
        chimeGain.gain.setValueAtTime(0.12, now + 0.05 + idx * 0.06)
        chimeGain.gain.exponentialRampToValueAtTime(0.001, now + 0.35 + idx * 0.06)
        chime.connect(chimeGain)
        chimeGain.connect(ctx.destination)
        chime.start(now + 0.05 + idx * 0.06)
        chime.stop(now + 0.36 + idx * 0.06)
      })
    }
  } catch {
    // ignore audio failure
  }
}

const COPY: Record<
  LocaleId,
  {
    modeRaffle: string
    modeClassic: string
    setupBtn: string
    titleHistory: string
    logTitle: string
    entriesLabel: string
    entriesHint: string
    throwOne: string
    throwThree: string
    throwTen: string
    clearDarts: string
    resetAll: string
    eliminationToggle: string
    bullseyeBonusToggle: string
    soundOn: string
    soundOff: string
    presetLunch: string
    presetStandup: string
    presetPrizes: string
    presetDecisions: string
    statThrows: string
    statRemaining: string
    bullseyeLabel: string
    outerBullLabel: string
    treblePrefix: string
    doublePrefix: string
    singlePrefix: string
    jackpotBadge: string
    clickToThrowHint: string
    emptyPoolMsg: string
    restorePool: string
    distributionTitle: string
    exportCsv: string
    copyLog: string
    classicTotalLabel: string
    classicAvgLabel: string
    classicHighLabel: string
    defaultEntries: string
    presetLunchText: string
    presetStandupText: string
    presetPrizesText: string
    presetDecisionsText: string
  }
> = {
  en: {
    modeRaffle: 'Custom Raffle',
    modeClassic: 'Classic 1–20',
    setupBtn: 'Sectors & Setup',
    titleHistory: 'Landing Results & Distribution',
    logTitle: 'Throw Log',
    entriesLabel: 'One entry per line (optional weight: Name * 3)',
    entriesHint: 'Arc angle scales with weight; CSPRNG picks exact landing',
    throwOne: 'Throw 1 Dart',
    throwThree: '3-Dart Round',
    throwTen: 'Auto 10x',
    clearDarts: 'Pull Darts',
    resetAll: 'Reset All',
    eliminationToggle: 'Eliminate hit sector (no-repeat)',
    bullseyeBonusToggle: 'Include Bullseye Jackpot (5%)',
    soundOn: 'Sound FX On',
    soundOff: 'Muted',
    presetLunch: 'Lunch',
    presetStandup: 'Standup',
    presetPrizes: 'Prizes',
    presetDecisions: 'Decision',
    statThrows: 'Throws',
    statRemaining: 'Active',
    bullseyeLabel: 'BULLSEYE!',
    outerBullLabel: 'Outer Bull (25)',
    treblePrefix: 'Treble',
    doublePrefix: 'Double',
    singlePrefix: 'Single',
    jackpotBadge: 'BULLSEYE JACKPOT',
    clickToThrowHint: 'Click anywhere on the dartboard or press Enter / Space when focused to throw.',
    emptyPoolMsg: 'All sectors have been eliminated! Restore the pool to throw again.',
    restorePool: 'Restore All Sectors',
    distributionTitle: 'Hit Frequency Breakdown',
    exportCsv: 'Export CSV',
    copyLog: 'Copy Log',
    classicTotalLabel: 'Score',
    classicAvgLabel: 'Avg',
    classicHighLabel: 'Best',
    defaultEntries: 'Ramen\nSushi\nTacos\nPizza\nBurgers\nCurry\nPho\nSalad Bowl',
    presetLunchText: 'Ramen\nSushi\nTacos\nPizza\nBurgers\nCurry\nPho\nSalad Bowl',
    presetStandupText: 'Alice\nBob\nCharlie\nDiana\nEvan\nFiona\nGeorge\nHannah',
    presetPrizesText: 'Grand Prize * 1\nMechanical Keyboard * 2\nCoffee Gift Card * 4\nSticker Pack * 6\nExtra Spin * 5',
    presetDecisionsText: 'Ship It Now\nRefactor First\nWrite More Tests\nGrab Coffee\nAsk the Team\nSleep on It',
  },
  'zh-CN': {
    modeRaffle: '自定义抽奖靶',
    modeClassic: '经典 1–20',
    setupBtn: '扇区与设置',
    titleHistory: '命中历史与概率统计',
    logTitle: '投掷记录',
    entriesLabel: '每行一个候选扇区（可选权重：名称 * 3）',
    entriesHint: '扇区弧度按权重比例分配，底层采用 CSPRNG 加密随机',
    throwOne: '投掷 1 镖',
    throwThree: '三镖回合',
    throwTen: '连续 10 镖',
    clearDarts: '拔出飞镖',
    resetAll: '全部重置',
    eliminationToggle: '命中后淘汰扇区（不重复抽签）',
    bullseyeBonusToggle: '启用红心大奖区（5% 概率）',
    soundOn: '音效开启',
    soundOff: '已静音',
    presetLunch: '午餐',
    presetStandup: '站会',
    presetPrizes: '奖池',
    presetDecisions: '决策',
    statThrows: '已投',
    statRemaining: '剩余',
    bullseyeLabel: '正中红心！',
    outerBullLabel: '外红心 (25)',
    treblePrefix: '三倍区 T',
    doublePrefix: '双倍区 D',
    singlePrefix: '单倍区 ',
    jackpotBadge: '红心大奖',
    clickToThrowHint: '直接点击靶盘任意位置，或点击下方按钮投掷飞镖。',
    emptyPoolMsg: '所有扇区都已抽完！点击恢复全部候选扇区即可继续。',
    restorePool: '恢复全部扇区',
    distributionTitle: '各目标命中频次统计',
    exportCsv: '导出 CSV',
    copyLog: '复制记录',
    classicTotalLabel: '总分',
    classicAvgLabel: '均分',
    classicHighLabel: '最高',
    defaultEntries: '拉面\n寿司\n火锅\n披萨\n汉堡\n咖喱饭\n烤肉\n轻食沙拉',
    presetLunchText: '拉面\n寿司\n火锅\n披萨\n汉堡\n咖喱饭\n烤肉\n轻食沙拉',
    presetStandupText: '小李\n小王\n小张\n小陈\n小赵\n小周\n小吴\n小林',
    presetPrizesText: '一等奖 Switch * 1\n机械键盘 * 2\n咖啡礼券 * 4\n周边贴纸 * 6\n再来一镖 * 5',
    presetDecisionsText: '立刻上线\n先重构一轮\n补单元测试\n先喝杯咖啡\n拉团队对齐\n明天再定',
  },
  ja: {
    modeRaffle: 'カスタム抽選',
    modeClassic: 'クラシック 1–20',
    setupBtn: '設定・編集',
    titleHistory: '的中ログと出現統計',
    logTitle: '投擲ログ',
    entriesLabel: '1 行につき 1 項目（重み指定可：項目名 * 3）',
    entriesHint: '扇形の幅は重みに比例し、CSPRNG で公平に抽選します',
    throwOne: '1 本投げる',
    throwThree: '3 本ラウンド',
    throwTen: '連続 10 本',
    clearDarts: 'ダーツを抜く',
    resetAll: '全リセット',
    eliminationToggle: '的中セクターを除外（重複なし）',
    bullseyeBonusToggle: 'ブルズアイ特別枠（5%）を有効化',
    soundOn: '効果音オン',
    soundOff: 'ミュート',
    presetLunch: 'ランチ',
    presetStandup: '朝会',
    presetPrizes: '景品',
    presetDecisions: '即決',
    statThrows: '投擲',
    statRemaining: '残り',
    bullseyeLabel: 'ブルズアイ！',
    outerBullLabel: 'アウターブル (25)',
    treblePrefix: 'トリプル T',
    doublePrefix: 'ダブル D',
    singlePrefix: 'シングル ',
    jackpotBadge: 'ブルズアイ大当たり',
    clickToThrowHint: 'ボードをクリックするか、下のボタンでダーツを投げられます。',
    emptyPoolMsg: 'すべてのセクターが選出されました！復元して再抽選できます。',
    restorePool: '全セクターを復元',
    distributionTitle: '的中回数ランキング',
    exportCsv: 'CSV 出力',
    copyLog: '履歴をコピー',
    classicTotalLabel: '合計',
    classicAvgLabel: '平均',
    classicHighLabel: '最高',
    defaultEntries: 'ラーメン\n寿司\nカレー\nピザ\nハンバーガー\nうどん\n焼肉\nサラダボウル',
    presetLunchText: 'ラーメン\n寿司\nカレー\nピザ\nハンバーガー\nうどん\n焼肉\nサラダボウル',
    presetStandupText: '佐藤\n鈴木\n高橋\n田中\n伊藤\n渡辺\n山本\n中村',
    presetPrizesText: '特賞ゲーム機 * 1\nキーボード * 2\nコーヒー券 * 4\nステッカー * 6\nもう1回 * 5',
    presetDecisionsText: '今すぐ公開\n先にリファクタ\nテスト追加\nコーヒー休憩\nチーム相談\n明日判断',
  },
}

export function DartboardRafflePickerTool() {
  const c = useLocalizedCopy(COPY)
  const [mode, setMode] = useState<BoardMode>('raffle')
  const [setupOpen, setSetupOpen] = useState(false)
  const [rawEntries, setRawEntries] = useState<string>(c.defaultEntries)
  const [eliminatedIds, setEliminatedIds] = useState<Set<string>>(() => new Set())
  const [eliminateOnHit, setEliminateOnHit] = useState(false)
  const [includeBullseye, setIncludeBullseye] = useState(true)
  const [soundEnabled, setSoundEnabled] = useState(true)
  const [boardDarts, setBoardDarts] = useState<DartHit[]>([])
  const [history, setHistory] = useState<DartHit[]>([])
  const [isThrowing, setIsThrowing] = useState(false)
  const [flashHitId, setFlashHitId] = useState<number | null>(null)

  const audioCtxRef = useRef<AudioContext | null>(null)
  const nextIdRef = useRef(1)
  const timersRef = useRef<number[]>([])

  const clearPendingThrows = useCallback(() => {
    timersRef.current.forEach((t) => window.clearTimeout(t))
    timersRef.current = []
    setIsThrowing(false)
  }, [])

  useEffect(() => {
    return () => {
      timersRef.current.forEach((t) => window.clearTimeout(t))
      timersRef.current = []
    }
  }, [])

  const allEntries = useMemo(() => parseEntries(rawEntries), [rawEntries])
  const activeEntries = useMemo(
    () => allEntries.filter((entry) => !eliminatedIds.has(entry.id)),
    [allEntries, eliminatedIds],
  )

  const slices = useMemo(() => {
    const totalWeight = activeEntries.reduce((sum, e) => sum + e.weight, 0) || 1
    let currentDeg = 0
    return activeEntries.map((entry) => {
      const span = (entry.weight / totalWeight) * 360
      const startDeg = currentDeg
      const endDeg = currentDeg + span
      currentDeg = endDeg
      return {
        ...entry,
        startDeg,
        endDeg,
        midDeg: startDeg + span / 2,
        sharePct: (entry.weight / totalWeight) * 100,
      }
    })
  }, [activeEntries])

  const throwSingleDart = useCallback(
    (currentEliminated?: Set<string>): { hit: DartHit | null; nextEliminated?: Set<string> } => {
      const nowStr = new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
      const id = nextIdRef.current++

      if (mode === 'classic') {
        // Weighted slightly toward realistic board area using uniform disk sampling
        const u = csprngFloat()
        const rNorm = Math.sqrt(u) // 0..1 across playing surface radius 158
        const r = rNorm * 158
        const angleDeg = csprngFloat() * 360
        const pos = polarToCartesian(200, 200, r, angleDeg)

        let ring: DartHit['ring'] = 'single'
        let points = 0
        let label = ''
        let detail = ''
        let color = '#E63946'

        if (r <= 11) {
          ring = 'inner-bull'
          points = 50
          label = c.bullseyeLabel
          detail = '50 pts'
          color = '#E63946'
        } else if (r <= 24) {
          ring = 'outer-bull'
          points = 25
          label = c.outerBullLabel
          detail = '25 pts'
          color = '#2A9D8F'
        } else {
          // Each sector spans 18 deg, sector 0 (20) centered at 0 deg (-9..+9)
          const shifted = (angleDeg + 9) % 360
          const sectorIndex = Math.floor(shifted / 18) % 20
          const sectorNum = CLASSIC_SECTORS[sectorIndex]
          const isEven = sectorIndex % 2 === 0

          if (r >= 92 && r <= 104) {
            ring = 'treble'
            points = sectorNum * 3
            label = `${c.treblePrefix}${sectorNum}`
            detail = `${points} pts`
            color = isEven ? '#E63946' : '#2A9D8F'
          } else if (r >= 146 && r <= 158) {
            ring = 'double'
            points = sectorNum * 2
            label = `${c.doublePrefix}${sectorNum}`
            detail = `${points} pts`
            color = isEven ? '#E63946' : '#2A9D8F'
          } else {
            ring = 'single'
            points = sectorNum
            label = `${c.singlePrefix}${sectorNum}`
            detail = `${points} pts`
            color = isEven ? '#18181B' : '#F4EBD0'
          }
        }

        return {
          hit: {
            id,
            mode: 'classic',
            label,
            detail,
            points,
            ring,
            x: pos.x,
            y: pos.y,
            color,
            timestamp: nowStr,
          },
        }
      }

      // Raffle mode
      const elimSet = currentEliminated ?? eliminatedIds
      const pool = allEntries.filter((e) => !elimSet.has(e.id))
      if (pool.length === 0) {
        return { hit: null }
      }

      if (includeBullseye && csprngFloat() < 0.05) {
        const bullR = Math.sqrt(csprngFloat()) * 20
        const bullAngle = csprngFloat() * 360
        const pos = polarToCartesian(200, 200, bullR, bullAngle)
        const picked = pool[csprngInt(pool.length)]
        let nextElim: Set<string> | undefined
        if (eliminateOnHit) {
          nextElim = new Set(elimSet)
          nextElim.add(picked.id)
        }
        return {
          hit: {
            id,
            mode: 'raffle',
            label: `${c.bullseyeLabel} ${picked.label}`,
            detail: c.jackpotBadge,
            points: 100,
            ring: 'inner-bull',
            x: pos.x,
            y: pos.y,
            color: '#E63946',
            timestamp: nowStr,
          },
          nextEliminated: nextElim,
        }
      }

      const totalWeight = pool.reduce((sum, e) => sum + e.weight, 0)
      let roll = csprngFloat() * totalWeight
      let chosenIndex = 0
      for (let i = 0; i < pool.length; i++) {
        roll -= pool[i].weight
        if (roll <= 0) {
          chosenIndex = i
          break
        }
      }
      const chosen = pool[chosenIndex]

      // Compute exact slice geometry for chosen entry in current pool
      let startDeg = 0
      for (let i = 0; i < chosenIndex; i++) {
        startDeg += (pool[i].weight / totalWeight) * 360
      }
      const span = (chosen.weight / totalWeight) * 360
      const margin = Math.min(span * 0.18, 6)
      const angleDeg = startDeg + margin + csprngFloat() * Math.max(0.5, span - margin * 2)
      const innerMin = includeBullseye ? 36 : 22
      const r = innerMin + Math.sqrt(csprngFloat()) * (150 - innerMin)
      const pos = polarToCartesian(200, 200, r, angleDeg)

      let nextElim: Set<string> | undefined
      if (eliminateOnHit) {
        nextElim = new Set(elimSet)
        nextElim.add(chosen.id)
      }

      return {
        hit: {
          id,
          mode: 'raffle',
          label: chosen.label,
          detail: `${((chosen.weight / totalWeight) * 100).toFixed(1)}%`,
          points: 1,
          ring: 'wedge',
          x: pos.x,
          y: pos.y,
          color: chosen.color,
          timestamp: nowStr,
        },
        nextEliminated: nextElim,
      }
    },
    [mode, allEntries, eliminatedIds, includeBullseye, eliminateOnHit, c],
  )

  const handleThrowBatch = useCallback(
    (count: number) => {
      if (isThrowing) return
      if (mode === 'raffle' && activeEntries.length === 0) return

      setIsThrowing(true)
      let runningElim = new Set(eliminatedIds)
      const planned: Array<{ hit: DartHit; nextElim?: Set<string> }> = []

      for (let i = 0; i < count; i++) {
        const res = throwSingleDart(runningElim)
        if (!res.hit) break
        planned.push({ hit: res.hit, nextElim: res.nextEliminated })
        if (res.nextEliminated) {
          runningElim = res.nextEliminated
        }
      }

      if (planned.length === 0) {
        setIsThrowing(false)
        return
      }

      const stepMs = count === 1 ? 0 : count <= 3 ? 210 : 90
      planned.forEach((item, idx) => {
        const timer = window.setTimeout(() => {
          setBoardDarts((prev) => [...prev.slice(-17), item.hit])
          setHistory((prev) => [item.hit, ...prev.slice(0, 199)])
          setFlashHitId(item.hit.id)
          if (item.nextElim) {
            setEliminatedIds(item.nextElim)
          }
          if (soundEnabled) {
            playDartSound(
              audioCtxRef,
              item.hit.ring === 'inner-bull' || item.hit.ring === 'treble',
            )
          }
          if (idx === planned.length - 1) {
            setIsThrowing(false)
          }
        }, idx * stepMs)
        timersRef.current.push(timer)
      })
    },
    [isThrowing, mode, activeEntries.length, eliminatedIds, throwSingleDart, soundEnabled],
  )

  const distribution = useMemo(() => {
    const counts = new Map<string, { label: string; count: number; color: string }>()
    for (const item of history) {
      if (item.mode !== mode) continue
      const existing = counts.get(item.label)
      if (existing) {
        existing.count += 1
      } else {
        counts.set(item.label, { label: item.label, count: 1, color: item.color })
      }
    }
    return [...counts.values()].sort((a, b) => b.count - a.count)
  }, [history, mode])

  const modeHistory = useMemo(
    () => history.filter((item) => item.mode === mode),
    [history, mode],
  )

  const classicStats = useMemo(() => {
    const list = history.filter((h) => h.mode === 'classic')
    const total = list.reduce((s, h) => s + h.points, 0)
    const best = list.reduce((m, h) => Math.max(m, h.points), 0)
    const avg = list.length > 0 ? (total / list.length).toFixed(1) : '0.0'
    return { total, best, avg }
  }, [history])

  const latestHit = modeHistory[0] ?? null

  const logText = useMemo(() => {
    return modeHistory
      .map(
        (h, idx) =>
          `#${modeHistory.length - idx} [${h.timestamp}] ${h.label} (${h.detail})`,
      )
      .join('\n')
  }, [modeHistory])

  const exportCsv = () => {
    if (modeHistory.length === 0) return
    const rows = [
      ['Throw', 'Time', 'Mode', 'Result', 'Detail', 'Points'].join(','),
      ...modeHistory.map((h, i) =>
        [
          modeHistory.length - i,
          h.timestamp,
          h.mode,
          `"${h.label.replaceAll('"', '""')}"`,
          `"${h.detail.replaceAll('"', '""')}"`,
          h.points,
        ].join(','),
      ),
    ]
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `dartboard-${mode}-log.csv`
    a.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const applyPreset = (text: string) => {
    clearPendingThrows()
    setMode('raffle')
    setRawEntries(text)
    setEliminatedIds(new Set())
    setBoardDarts([])
  }

  const handleResetAll = () => {
    clearPendingThrows()
    setEliminatedIds(new Set())
    setBoardDarts([])
    setHistory([])
    setFlashHitId(null)
  }

  return (
    <div className="flex flex-1 flex-col gap-3">
      <ToolPanel className="lg:flex lg:flex-1 lg:flex-col">
        {/* Single-Row Top Studio Bar */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] pb-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center rounded-[var(--pt-radius-pill)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-0.5">
              <button
                type="button"
                aria-pressed={mode === 'raffle'}
                onClick={() => {
                  clearPendingThrows()
                  setMode('raffle')
                  setBoardDarts([])
                }}
                className={cn(
                  'inline-flex cursor-pointer items-center gap-1 rounded-[var(--pt-radius-pill)] px-2.5 py-1 text-xs font-semibold transition-colors',
                  mode === 'raffle'
                    ? 'bg-[var(--pt-ink)] text-[var(--pt-surface-elevated)]'
                    : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                )}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{c.modeRaffle}</span>
              </button>
              <button
                type="button"
                aria-pressed={mode === 'classic'}
                onClick={() => {
                  clearPendingThrows()
                  setMode('classic')
                  setBoardDarts([])
                }}
                className={cn(
                  'inline-flex cursor-pointer items-center gap-1 rounded-[var(--pt-radius-pill)] px-2.5 py-1 text-xs font-semibold transition-colors',
                  mode === 'classic'
                    ? 'bg-[var(--pt-ink)] text-[var(--pt-surface-elevated)]'
                    : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                )}
              >
                <Crosshair className="h-3.5 w-3.5" />
                <span>{c.modeClassic}</span>
              </button>
            </div>

            {mode === 'raffle' && (
              <div className="inline-flex flex-wrap items-center rounded-[var(--pt-radius-pill)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-0.5">
                {(
                  [
                    [c.presetLunch, c.presetLunchText],
                    [c.presetStandup, c.presetStandupText],
                    [c.presetPrizes, c.presetPrizesText],
                    [c.presetDecisions, c.presetDecisionsText],
                  ] as const
                ).map(([label, text]) => {
                  const active = rawEntries.trim() === text.trim()
                  return (
                    <button
                      key={label}
                      type="button"
                      aria-pressed={active}
                      onClick={() => applyPreset(text)}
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
                {c.statThrows} {modeHistory.length}
              </span>
              <span aria-hidden="true">·</span>
              {mode === 'raffle' ? (
                <span>
                  {c.statRemaining} {activeEntries.length}/{allEntries.length}
                </span>
              ) : (
                <span>
                  {c.classicTotalLabel} {classicStats.total} · {c.classicAvgLabel} {classicStats.avg} · {c.classicHighLabel} {classicStats.best}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <ToolButton
              variant="ghost"
              size="sm"
              onClick={() => setSoundEnabled((prev) => !prev)}
              aria-label={soundEnabled ? c.soundOn : c.soundOff}
              title={soundEnabled ? c.soundOn : c.soundOff}
            >
              {soundEnabled ? (
                <Volume2 className="h-3.5 w-3.5" />
              ) : (
                <VolumeX className="h-3.5 w-3.5" />
              )}
            </ToolButton>

            <ToolButton
              variant={setupOpen ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => setSetupOpen((v) => !v)}
              aria-expanded={setupOpen}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>{c.setupBtn}</span>
            </ToolButton>

            <ToolButton
              variant="ghost"
              size="sm"
              onClick={handleResetAll}
              title={c.resetAll}
              aria-label={c.resetAll}
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </ToolButton>
          </div>
        </div>

        {/* Collapsible Setup / Scoring Drawer */}
        {setupOpen && (
          <div className="mb-3 rounded-lg border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3">
            {mode === 'raffle' ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-[var(--pt-border-subtle)] pb-2.5">
                  <ToolToggle
                    checked={eliminateOnHit}
                    onChange={setEliminateOnHit}
                    label={c.eliminationToggle}
                  />
                  <ToolToggle
                    checked={includeBullseye}
                    onChange={setIncludeBullseye}
                    label={c.bullseyeBonusToggle}
                  />
                </div>

                <ToolField label={c.entriesLabel} hint={c.entriesHint}>
                  <ToolTextarea
                    rows={5}
                    value={rawEntries}
                    onChange={(e) => {
                      clearPendingThrows()
                      setRawEntries(e.target.value)
                      setEliminatedIds(new Set())
                    }}
                    className="pt-mono text-xs"
                  />
                </ToolField>

                <div className="flex flex-wrap gap-1.5">
                  {slices.slice(0, 16).map((s) => (
                    <span
                      key={s.id}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[var(--pt-border)] bg-[var(--pt-surface)] px-2.5 py-0.5 text-xs text-[var(--pt-ink)]"
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: s.color }}
                      />
                      <span className="max-w-[110px] truncate font-medium">{s.label}</span>
                      <span className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                        {s.sharePct.toFixed(0)}%
                      </span>
                    </span>
                  ))}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2 text-xs text-[var(--pt-ink-soft)] sm:grid-cols-4">
                <div className="flex items-center justify-between rounded border border-[var(--pt-border)] bg-[var(--pt-surface)] px-2.5 py-2 pt-mono">
                  <span>{c.bullseyeLabel}</span>
                  <ToolBadge tone="danger">50</ToolBadge>
                </div>
                <div className="flex items-center justify-between rounded border border-[var(--pt-border)] bg-[var(--pt-surface)] px-2.5 py-2 pt-mono">
                  <span>{c.outerBullLabel}</span>
                  <ToolBadge tone="success">25</ToolBadge>
                </div>
                <div className="flex items-center justify-between rounded border border-[var(--pt-border)] bg-[var(--pt-surface)] px-2.5 py-2 pt-mono">
                  <span>{c.treblePrefix}20</span>
                  <ToolBadge tone="accent">60</ToolBadge>
                </div>
                <div className="flex items-center justify-between rounded border border-[var(--pt-border)] bg-[var(--pt-surface)] px-2.5 py-2 pt-mono">
                  <span>{c.doublePrefix}20</span>
                  <ToolBadge tone="accent2">40</ToolBadge>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Centered Interactive Dartboard Stage */}
        <div className="flex flex-col items-center justify-center gap-2.5 py-1 lg:my-auto">
          <div className="relative w-full max-w-[330px] sm:max-w-[380px] lg:w-[clamp(290px,calc(100svh-24rem),450px)] lg:max-w-full">
            <svg
              viewBox="0 0 400 400"
              className="aspect-square h-auto w-full select-none drop-shadow-md"
              role="button"
              tabIndex={0}
              aria-label={c.throwOne}
              onClick={() => handleThrowBatch(1)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  handleThrowBatch(1)
                }
              }}
              style={{ cursor: 'crosshair' }}
            >
                {/* Outer Surround Chassis */}
                <circle cx="200" cy="200" r="194" fill="#16161A" stroke="#3F3F46" strokeWidth="4" />
                <circle cx="200" cy="200" r="164" fill="#0B0B0D" stroke="#52525B" strokeWidth="1.5" />

                {mode === 'classic' ? (
                  <>
                    {/* Classic 20 Sectors */}
                    {CLASSIC_SECTORS.map((num, idx) => {
                      const start = idx * 18 - 9
                      const end = start + 18
                      const isEven = idx % 2 === 0
                      const singleFill = isEven ? '#17171B' : '#F3EAD3'
                      const ringFill = isEven ? '#D62828' : '#2A9D8F'
                      const numPos = polarToCartesian(200, 200, 178, idx * 18)

                      return (
                        <g key={num}>
                          {/* Inner Single */}
                          <path
                            d={describeArcSlice(200, 200, 24, 92, start, end)}
                            fill={singleFill}
                            stroke="#8E8E98"
                            strokeWidth="0.7"
                          />
                          {/* Treble Ring */}
                          <path
                            d={describeArcSlice(200, 200, 92, 104, start, end)}
                            fill={ringFill}
                            stroke="#D4D4D8"
                            strokeWidth="0.8"
                          />
                          {/* Outer Single */}
                          <path
                            d={describeArcSlice(200, 200, 104, 146, start, end)}
                            fill={singleFill}
                            stroke="#8E8E98"
                            strokeWidth="0.7"
                          />
                          {/* Double Ring */}
                          <path
                            d={describeArcSlice(200, 200, 146, 158, start, end)}
                            fill={ringFill}
                            stroke="#D4D4D8"
                            strokeWidth="0.8"
                          />
                          {/* Sector Number */}
                          <text
                            x={numPos.x}
                            y={numPos.y}
                            textAnchor="middle"
                            dominantBaseline="central"
                            fill="#F4F4F5"
                            fontSize="13"
                            fontWeight="700"
                            fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                          >
                            {num}
                          </text>
                        </g>
                      )
                    })}
                    {/* Outer Bull (25) */}
                    <circle cx="200" cy="200" r="24" fill="#2A9D8F" stroke="#E4E4E7" strokeWidth="1.2" />
                    {/* Inner Bull (50) */}
                    <circle cx="200" cy="200" r="11" fill="#D62828" stroke="#E4E4E7" strokeWidth="1.2" />
                  </>
                ) : (
                  <>
                    {/* Custom Raffle Wedges */}
                    {slices.length === 1 ? (
                      <g>
                        <circle
                          cx="200"
                          cy="200"
                          r="158"
                          fill={slices[0].color}
                          stroke="#F4F4F5"
                          strokeWidth="1.5"
                        />
                        <text
                          x="200"
                          y="112"
                          textAnchor="middle"
                          dominantBaseline="central"
                          fill="#FFFFFF"
                          fontSize="16"
                          fontWeight="800"
                        >
                          {slices[0].label.slice(0, 18)}
                        </text>
                      </g>
                    ) : (
                      slices.map((slice) => {
                        const span = slice.endDeg - slice.startDeg
                        const labelR = span < 18 ? 124 : 108
                        const pos = polarToCartesian(200, 200, labelR, slice.midDeg)
                        const textRotate =
                          slice.midDeg > 180 ? slice.midDeg - 90 + 180 : slice.midDeg - 90
                        const maxChars = span < 20 ? 8 : span < 35 ? 12 : 16
                        const truncated =
                          slice.label.length > maxChars
                            ? `${slice.label.slice(0, maxChars - 1)}…`
                            : slice.label
                        const isLatest = latestHit?.label === slice.label

                        return (
                          <g key={slice.id}>
                            <path
                              d={describeArcSlice(
                                200,
                                200,
                                includeBullseye ? 26 : 12,
                                158,
                                slice.startDeg,
                                slice.endDeg,
                              )}
                              fill={slice.color}
                              fillOpacity={isLatest ? 1 : 0.88}
                              stroke={isLatest ? '#FFFFFF' : '#18181B'}
                              strokeWidth={isLatest ? '2.5' : '1.4'}
                            />
                            {/* Decorative outer ring band */}
                            <path
                              d={describeArcSlice(200, 200, 148, 158, slice.startDeg, slice.endDeg)}
                              fill="#000000"
                              fillOpacity="0.18"
                            />
                            {span >= 10 && (
                              <text
                                x={pos.x}
                                y={pos.y}
                                textAnchor="middle"
                                dominantBaseline="central"
                                transform={`rotate(${textRotate.toFixed(1)}, ${pos.x.toFixed(1)}, ${pos.y.toFixed(1)})`}
                                fill="#FFFFFF"
                                fontSize={span < 18 ? '10' : span < 32 ? '11.5' : '13'}
                                fontWeight="700"
                                style={{
                                  textShadow: '0 1px 3px rgba(0,0,0,0.75)',
                                }}
                              >
                                {truncated}
                              </text>
                            )}
                          </g>
                        )
                      })
                    )}

                    {/* Inner Concentric Guide Ring */}
                    <circle
                      cx="200"
                      cy="200"
                      r="96"
                      fill="none"
                      stroke="rgba(255,255,255,0.28)"
                      strokeWidth="1"
                      strokeDasharray="4 4"
                    />

                    {/* Center Bullseye */}
                    {includeBullseye ? (
                      <>
                        <circle cx="200" cy="200" r="26" fill="#18181B" stroke="#F4F4F5" strokeWidth="1.5" />
                        <circle cx="200" cy="200" r="18" fill="#E63946" stroke="#FFFFFF" strokeWidth="1.5" />
                        <text
                          x="200"
                          y="200"
                          textAnchor="middle"
                          dominantBaseline="central"
                          fill="#FFFFFF"
                          fontSize="9"
                          fontWeight="800"
                          fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                        >
                          BULL
                        </text>
                      </>
                    ) : (
                      <circle cx="200" cy="200" r="12" fill="#18181B" stroke="#FFFFFF" strokeWidth="1.5" />
                    )}

                    {/* Outer Rim Tick Marks */}
                    {Array.from({ length: 36 }).map((_, i) => {
                      const p1 = polarToCartesian(200, 200, 168, i * 10)
                      const p2 = polarToCartesian(200, 200, i % 3 === 0 ? 182 : 176, i * 10)
                      return (
                        <line
                          key={i}
                          x1={p1.x}
                          y1={p1.y}
                          x2={p2.x}
                          y2={p2.y}
                          stroke={i % 3 === 0 ? '#A1A1AA' : '#52525B'}
                          strokeWidth={i % 3 === 0 ? '1.8' : '1'}
                        />
                      )
                    })}
                  </>
                )}

                {/* Landed Dart Pins */}
                {boardDarts.map((dart) => {
                  const isNewest = dart.id === flashHitId
                  return (
                    <g key={dart.id}>
                      {isNewest && (
                        <circle
                          cx={dart.x}
                          cy={dart.y}
                          r="16"
                          fill="none"
                          stroke="#FDE047"
                          strokeWidth="2.5"
                          opacity="0.9"
                        />
                      )}
                      {/* Shadow */}
                      <line
                        x1={dart.x}
                        y1={dart.y}
                        x2={dart.x + 14}
                        y2={dart.y + 12}
                        stroke="rgba(0,0,0,0.45)"
                        strokeWidth="3"
                        strokeLinecap="round"
                      />
                      {/* Dart tip point */}
                      <circle
                        cx={dart.x}
                        cy={dart.y}
                        r="3.2"
                        fill="#FFFFFF"
                        stroke="#09090B"
                        strokeWidth="1.5"
                      />
                      {/* Dart shaft & flight */}
                      <line
                        x1={dart.x}
                        y1={dart.y}
                        x2={dart.x + 18}
                        y2={dart.y - 22}
                        stroke="#E4E4E7"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                      />
                      <polygon
                        points={`${dart.x + 13},${dart.y - 16} ${dart.x + 25},${dart.y - 21} ${dart.x + 22},${dart.y - 30} ${dart.x + 15},${dart.y - 24}`}
                        fill={isNewest ? '#FACC15' : '#F43F5E'}
                        stroke="#09090B"
                        strokeWidth="1"
                      />
                    </g>
                  )
                })}
            </svg>
          </div>

          {/* Reserved-Height Hit Readout / Empty Pool CTA */}
          <div className="flex min-h-[38px] flex-wrap items-center justify-center gap-2 text-center">
            {mode === 'raffle' && activeEntries.length === 0 ? (
              <>
                <span className="text-xs text-[var(--pt-ink-soft)]">{c.emptyPoolMsg}</span>
                <ToolButton
                  size="sm"
                  variant="primary"
                  onClick={() => setEliminatedIds(new Set())}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {c.restorePool}
                </ToolButton>
              </>
            ) : latestHit ? (
              <>
                <ToolBadge
                  tone={
                    latestHit.ring === 'inner-bull' || latestHit.ring === 'treble'
                      ? 'accent'
                      : 'neutral'
                  }
                >
                  <Trophy className="h-3 w-3" />
                  <span>{latestHit.detail}</span>
                </ToolBadge>
                <span className="pt-display text-xl font-bold text-[var(--pt-ink)]">
                  {latestHit.label}
                </span>
                {mode === 'classic' && modeHistory.length > 1 && (
                  <div className="flex items-center gap-1 pt-mono text-xs text-[var(--pt-ink-muted)]">
                    {modeHistory.slice(1, 3).map((h) => (
                      <span
                        key={h.id}
                        className="rounded border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-1.5 py-0.5"
                      >
                        {h.label} (+{h.points})
                      </span>
                    ))}
                  </div>
                )}
              </>
            ) : null}
          </div>

          {/* Action Throw Controls */}
          <div className="flex flex-wrap items-center justify-center gap-2">
            <ToolButton
              variant="primary"
              disabled={isThrowing || (mode === 'raffle' && activeEntries.length === 0)}
              onClick={() => handleThrowBatch(1)}
            >
              <Crosshair className="h-3.5 w-3.5" />
              {c.throwOne}
            </ToolButton>
            <ToolButton
              variant="secondary"
              disabled={isThrowing || (mode === 'raffle' && activeEntries.length === 0)}
              onClick={() => handleThrowBatch(3)}
            >
              {c.throwThree}
            </ToolButton>
            <ToolButton
              variant="secondary"
              disabled={isThrowing || (mode === 'raffle' && activeEntries.length === 0)}
              onClick={() => handleThrowBatch(10)}
            >
              {c.throwTen}
            </ToolButton>
            {boardDarts.length > 0 && (
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={() => setBoardDarts([])}
              >
                <Trash2 className="h-3.5 w-3.5" />
                {c.clearDarts}
              </ToolButton>
            )}
          </div>
        </div>
      </ToolPanel>

      {/* Externalized Operation Hint */}
      <p className="px-1 text-center pt-mono text-xs text-[var(--pt-ink-muted)]">
        {c.clickToThrowHint}
      </p>

      {/* Distribution & History Panel (shown only when populated) */}
      {modeHistory.length > 0 && (
        <ToolPanel
          title={c.titleHistory}
          actions={
            <div className="flex items-center gap-1.5">
              <CopyButton value={logText} label={c.copyLog} />
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={exportCsv}
              >
                <Download className="h-3.5 w-3.5" />
                {c.exportCsv}
              </ToolButton>
            </div>
          }
        >
          <div className="grid gap-4 md:grid-cols-2">
            {/* Frequency Bars */}
            <div className="space-y-2">
              <div className="pt-label">{c.distributionTitle}</div>
              <div className="max-h-60 space-y-1.5 overflow-y-auto pr-1">
                {distribution.map((item) => {
                  const pct = (item.count / modeHistory.length) * 100
                  return (
                    <div key={item.label} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="truncate font-medium text-[var(--pt-ink)]">
                          {item.label}
                        </span>
                        <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                          {item.count} ({pct.toFixed(1)}%)
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--pt-surface-alt)]">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${Math.max(4, pct)}%`,
                            backgroundColor: item.color,
                          }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Chronological Throw Log */}
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 pt-label">
                <History className="h-3.5 w-3.5" />
                <span>{c.logTitle}</span>
              </div>
              <div className="max-h-60 space-y-1 overflow-y-auto pr-1">
                {modeHistory.slice(0, 40).map((hit, idx) => (
                  <div
                    key={hit.id}
                    className="flex items-center justify-between rounded-md border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] px-2.5 py-1.5 text-xs"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                        #{modeHistory.length - idx}
                      </span>
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: hit.color }}
                      />
                      <span className="truncate font-semibold text-[var(--pt-ink)]">
                        {hit.label}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-2 pt-mono text-xs text-[var(--pt-ink-muted)]">
                      <span>{hit.detail}</span>
                      <span>{hit.timestamp}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </ToolPanel>
      )}
    </div>
  )
}
