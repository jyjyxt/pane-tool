import {
  Download,
  RotateCcw,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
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

type PoolMode = 'finite' | 'weighted'
type RarityTier = 'SSR' | 'SR' | 'R' | 'N'

interface CapsuleSpec {
  id: string
  label: string
  count: number
  rarity: RarityTier
  color: string
}

interface PullRecord {
  id: number
  label: string
  rarity: RarityTier
  color: string
  time: string
}

const CAPSULE_COLORS = [
  '#f5326f',
  '#8457ea',
  '#10a8cb',
  '#f59e0b',
  '#10b981',
  '#ec4899',
  '#3b82f6',
  '#ef4444',
]

const RARITY_COLORS: Record<RarityTier, string> = {
  SSR: '#f59e0b',
  SR: '#8457ea',
  R: '#10a8cb',
  N: '#6b7280',
}

const COPY: Record<
  LocaleId,
  {
    eyebrowMachine: string
    titleMachine: string
    eyebrowPool: string
    titlePool: string
    eyebrowLog: string
    titleLog: string
    modeLabel: string
    modeFinite: string
    modeWeighted: string
    turnOne: string
    turnFive: string
    refillBtn: string
    soundOn: string
    soundOff: string
    poolInputLabel: string
    poolInputHint: string
    presetParty: string
    presetLunch: string
    presetClassroom: string
    presetGacha: string
    statRemaining: string
    statPulled: string
    statSsrCount: string
    statLast: string
    crankHint: string
    spinningLabel: string
    emptyPoolMsg: string
    latestBanner: string
    exportCsv: string
    copyMd: string
    clearLog: string
    noLog: string
    colIndex: string
    colRarity: string
    colPrize: string
    colTime: string
    sampleParty: string
    sampleLunch: string
    sampleClassroom: string
    sampleGacha: string
  }
> = {
  en: {
    eyebrowMachine: 'Interactive Capsule Dispenser',
    titleMachine: 'Capsule Gachapon Raffle Machine',
    eyebrowPool: 'Capsule Pool & Odds',
    titlePool: 'Configure Prizes, Counts & Rarity',
    eyebrowLog: 'Dispensed Capsules',
    titleLog: 'Draw History & Audit Log',
    modeLabel: 'Draw Mode',
    modeFinite: 'Finite Raffle (No Repeat Until Refill)',
    modeWeighted: 'Infinite Weighted Gacha (Odds)',
    turnOne: 'Turn Crank ×1',
    turnFive: 'Multi-Pull ×5',
    refillBtn: 'Refill Globe',
    soundOn: 'Sound On',
    soundOff: 'Muted',
    poolInputLabel: 'Entries (Name * Count or [SSR] Name * Weight)',
    poolInputHint: 'Optional rarity tag [SSR]/[SR]/[R]/[N] and * number',
    presetParty: 'Event Prizes',
    presetLunch: 'Team Lunch',
    presetClassroom: 'Classroom',
    presetGacha: 'Collectibles',
    statRemaining: 'In Globe',
    statPulled: 'Total Pulls',
    statSsrCount: 'SSR Hits',
    statLast: 'Last Drop',
    crankHint: 'Click the crank or button to dispense a CSPRNG capsule',
    spinningLabel: 'Clack-clack... Dispensing!',
    emptyPoolMsg: 'Globe is empty! Click Refill Globe to reload all capsules.',
    latestBanner: 'Capsule Cracked Open',
    exportCsv: 'Export CSV',
    copyMd: 'Copy Markdown',
    clearLog: 'Clear Log',
    noLog: 'Turn the crank to drop your first capsule into the tray.',
    colIndex: '#',
    colRarity: 'Tier',
    colPrize: 'Capsule Item',
    colTime: 'Time',
    sampleParty:
      '[SSR] Mechanical Keyboard * 1\n[SR] Wireless Earbuds * 2\n[R] Coffee Gift Card * 5\n[N] Desk Sticker Pack * 8',
    sampleLunch:
      '[SR] Ramen Bar * 3\n[R] Sushi Bento * 3\n[R] Spicy Hotpot * 3\n[N] Salad Bowl * 2\n[N] Craft Burgers * 3',
    sampleClassroom:
      '[SSR] Homework Free Pass * 1\n[SR] Pick Any Seat * 2\n[R] +5 Bonus Points * 4\n[N] Team Captain * 5',
    sampleGacha:
      '[SSR] Golden Mecha Cat * 3\n[SR] Neon Cyber Fox * 12\n[R] Retro Pixel Frog * 30\n[N] Pocket Sloth * 55',
  },
  'zh-CN': {
    eyebrowMachine: '互动实体感扭蛋机',
    titleMachine: '扭蛋机随机抽奖与概率扭蛋模拟器',
    eyebrowPool: '扭蛋池与权重配置',
    titlePool: '自定义奖品、颗数与稀有度',
    eyebrowLog: '出蛋记录',
    titleLog: '历史抽签流水与审计表',
    modeLabel: '抽奖模式',
    modeFinite: '有限扭蛋池（抽完即止 / 不重复）',
    modeWeighted: '无限概率扭蛋（按权重放回抽取）',
    turnOne: '拧动把手 ×1',
    turnFive: '五连扭蛋 ×5',
    refillBtn: '重新装满扭蛋',
    soundOn: '音效开',
    soundOff: '已静音',
    poolInputLabel: '每行一项（支持 [SSR] 奖品 * 数量/权重）',
    poolInputHint: '可选前缀 [SSR]/[SR]/[R]/[N] 与 * 颗数，默认 1 颗',
    presetParty: '年会抽奖',
    presetLunch: '今天吃什么',
    presetClassroom: '课堂激励',
    presetGacha: '潮玩图鉴',
    statRemaining: '球仓剩余',
    statPulled: '累计扭蛋',
    statSsrCount: 'SSR 命中',
    statLast: '最新出蛋',
    crankHint: '点击旋钮或按钮，通过加密随机数 (CSPRNG) 掉出一颗扭蛋',
    spinningLabel: '咔哒咔哒… 扭蛋滚落中！',
    emptyPoolMsg: '球仓已空！点击“重新装满扭蛋”即可重置全部胶囊。',
    latestBanner: '扭蛋已打开',
    exportCsv: '导出 CSV',
    copyMd: '复制 Markdown',
    clearLog: '清空记录',
    noLog: '拧动扭蛋机把手，掉落你的第一颗惊喜扭蛋。',
    colIndex: '序号',
    colRarity: '稀有度',
    colPrize: '扭蛋内容',
    colTime: '时间',
    sampleParty:
      '[SSR] 定制机械键盘 * 1\n[SR] 降噪蓝牙耳机 * 2\n[R] 精品咖啡券 * 5\n[N] 限量贴纸盲袋 * 8',
    sampleLunch:
      '[SR] 日式豚骨拉面 * 3\n[R] 潮汕牛肉火锅 * 3\n[R] 现烤鳗鱼饭 * 3\n[N] 轻食能量碗 * 2\n[N] 手工汉堡 * 3',
    sampleClassroom:
      '[SSR] 免作业金牌 * 1\n[SR] 自由选座一天 * 2\n[R] 平时分 +5 * 4\n[N] 课代表体验卡 * 5',
    sampleGacha:
      '[SSR] 鎏金机甲招财猫 * 3\n[SR] 赛博霓虹狐 * 12\n[R] 复古像素蛙 * 30\n[N] 摸鱼小树懒 * 55',
  },
  ja: {
    eyebrowMachine: 'インタラクティブ抽選機',
    titleMachine: 'カプセルガチャポン抽選マシン',
    eyebrowPool: 'カプセル構成＆確率',
    titlePool: '景品・個数・レアリティ設定',
    eyebrowLog: '排出ログ',
    titleLog: '抽選履歴＆監査テーブル',
    modeLabel: '抽選モード',
    modeFinite: '有限カプセル（在庫消費・重複なし）',
    modeWeighted: '無限重み付けガチャ（確率抽選）',
    turnOne: 'ハンドルを回す ×1',
    turnFive: '5連ガチャ ×5',
    refillBtn: 'カプセル補充',
    soundOn: '効果音 ON',
    soundOff: 'ミュート',
    poolInputLabel: '1行1項目（[SSR] 景品名 * 個数/重み）',
    poolInputHint: '任意タグ [SSR]/[SR]/[R]/[N] と * 数量を指定可能',
    presetParty: 'イベント景品',
    presetLunch: '今日のランチ',
    presetClassroom: 'クラスご褒美',
    presetGacha: 'コレクション',
    statRemaining: '残りカプセル',
    statPulled: '累計回数',
    statSsrCount: 'SSR 排出',
    statLast: '直近の結果',
    crankHint: 'ハンドルまたはボタンをクリックすると CSPRNG で公平に排出します',
    spinningLabel: 'ガチャガチャ… 排出中！',
    emptyPoolMsg: 'カプセルが空になりました！「カプセル補充」で補充できます。',
    latestBanner: 'カプセル開封！',
    exportCsv: 'CSV 書き出し',
    copyMd: 'Markdown コピー',
    clearLog: '履歴クリア',
    noLog: 'ハンドルを回して最初のカプセルを排出してみましょう。',
    colIndex: '#',
    colRarity: 'レア度',
    colPrize: '排出アイテム',
    colTime: '時刻',
    sampleParty:
      '[SSR] メカニカルキーボード * 1\n[SR] ワイヤレスイヤホン * 2\n[R] カフェギフト券 * 5\n[N] オリジナルステッカー * 8',
    sampleLunch:
      '[SR] 濃厚豚骨ラーメン * 3\n[R] お寿司ランチ * 3\n[R] スパイスカレー * 3\n[N] パワーサラダ * 2\n[N] グルメバーガー * 3',
    sampleClassroom:
      '[SSR] 宿題パス券 * 1\n[SR] 好きな席選択権 * 2\n[R] ボーナス +5点 * 4\n[N] リーダー指名権 * 5',
    sampleGacha:
      '[SSR] 黄金メカ招き猫 * 3\n[SR] サイバーネオン狐 * 12\n[R] ドット絵カエル * 30\n[N] のんびりナマケモノ * 55',
  },
}

function secureRandomInt(maxExclusive: number): number {
  if (maxExclusive <= 1) return 0
  const buf = new Uint32Array(1)
  const limit = Math.floor(0x100000000 / maxExclusive) * maxExclusive
  let val = 0
  do {
    crypto.getRandomValues(buf)
    val = buf[0]
  } while (val >= limit)
  return val % maxExclusive
}

function parsePoolLines(raw: string): CapsuleSpec[] {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)

  return lines.map((line, idx) => {
    let rarity: RarityTier = 'R'
    let rest = line
    const tagMatch = rest.match(/^\[(SSR|SR|R|N)\]\s*/i)
    if (tagMatch) {
      rarity = tagMatch[1].toUpperCase() as RarityTier
      rest = rest.slice(tagMatch[0].length)
    }

    let count = 1
    const countMatch = rest.match(/^(.*?)(?:\s*[*×]\s*|\s+x\s*)(\d+)\s*$/)
    if (countMatch && countMatch[1].trim()) {
      rest = countMatch[1].trim()
      count = Math.max(1, Math.min(500, Number(countMatch[2])))
    }

    const color =
      tagMatch ? RARITY_COLORS[rarity] : CAPSULE_COLORS[idx % CAPSULE_COLORS.length]

    return {
      id: `${idx}-${rest}`,
      label: rest,
      count,
      rarity,
      color,
    }
  })
}

export function CapsuleGachaponPickerTool() {
  const c = useLocalizedCopy(COPY)
  const [mode, setMode] = useState<PoolMode>('finite')
  const [rawInput, setRawInput] = useState(c.sampleParty)
  const [soundEnabled, setSoundEnabled] = useState(true)
  const [crankAngle, setCrankAngle] = useState(0)
  const [isDispensing, setIsDispensing] = useState(false)
  const [consumedMap, setConsumedMap] = useState<Record<string, number>>({})
  const [latestBatch, setLatestBatch] = useState<PullRecord[]>([])
  const [history, setHistory] = useState<PullRecord[]>([])
  const nextIdRef = useRef(1)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const dispenseTimerRef = useRef<number | null>(null)

  const cancelDispense = useCallback(() => {
    if (dispenseTimerRef.current !== null) {
      window.clearTimeout(dispenseTimerRef.current)
      dispenseTimerRef.current = null
    }
    setIsDispensing(false)
  }, [])

  useEffect(() => {
    return () => {
      if (dispenseTimerRef.current !== null) {
        window.clearTimeout(dispenseTimerRef.current)
        dispenseTimerRef.current = null
      }
    }
  }, [])

  const specs = useMemo(() => parsePoolLines(rawInput), [rawInput])

  const remainingSpecs = useMemo(() => {
    return specs
      .map((s) => ({
        ...s,
        remaining:
          mode === 'finite' ? Math.max(0, s.count - (consumedMap[s.id] ?? 0)) : s.count,
      }))
      .filter((s) => s.remaining > 0)
  }, [specs, consumedMap, mode])

  const totalRemaining = useMemo(
    () => remainingSpecs.reduce((acc, s) => acc + s.remaining, 0),
    [remainingSpecs],
  )

  // Build visual capsules inside the glass globe (capped at 28 for crisp SVG rendering)
  const globeCapsules = useMemo(() => {
    const expanded: Array<{ color: string; rarity: RarityTier; key: string }> = []
    for (const s of remainingSpecs) {
      const capCount = Math.min(s.remaining, 12)
      for (let i = 0; i < capCount; i++) {
        expanded.push({ color: s.color, rarity: s.rarity, key: `${s.id}-${i}` })
      }
    }
    const visible = expanded.slice(0, 26)
    return visible.map((cap, idx) => {
      const row = Math.floor(idx / 6)
      const col = idx % 6
      const jitterX = ((idx * 37) % 13) - 6
      const jitterY = ((idx * 29) % 9) - 4
      const x = 66 + col * 33 + (row % 2 === 1 ? 12 : 0) + jitterX
      const y = 178 - row * 28 + jitterY
      const rot = ((idx * 53) % 70) - 35
      return { ...cap, x, y, rot }
    })
  }, [remainingSpecs])

  const playSound = useCallback(
    (kind: 'ratchet' | 'drop' | 'ssr') => {
      if (!soundEnabled || typeof window === 'undefined') return
      try {
        if (!audioCtxRef.current) {
          const AudioCtx =
            window.AudioContext ||
            (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
          audioCtxRef.current = new AudioCtx()
        }
        const ctx = audioCtxRef.current
        if (ctx.state === 'suspended') void ctx.resume()
        const now = ctx.currentTime

        if (kind === 'ratchet') {
          for (let i = 0; i < 4; i++) {
            const osc = ctx.createOscillator()
            const g = ctx.createGain()
            osc.type = 'triangle'
            osc.frequency.setValueAtTime(220 + i * 35, now + i * 0.08)
            g.gain.setValueAtTime(0.12, now + i * 0.08)
            g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.05)
            osc.connect(g)
            g.connect(ctx.destination)
            osc.start(now + i * 0.08)
            osc.stop(now + i * 0.08 + 0.06)
          }
        } else if (kind === 'drop') {
          const osc = ctx.createOscillator()
          const g = ctx.createGain()
          osc.type = 'sine'
          osc.frequency.setValueAtTime(520, now)
          osc.frequency.exponentialRampToValueAtTime(780, now + 0.14)
          g.gain.setValueAtTime(0.15, now)
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.22)
          osc.connect(g)
          g.connect(ctx.destination)
          osc.start(now)
          osc.stop(now + 0.24)
        } else {
          const notes = [523.25, 659.25, 783.99, 1046.5]
          notes.forEach((freq, idx) => {
            const osc = ctx.createOscillator()
            const g = ctx.createGain()
            osc.type = 'triangle'
            osc.frequency.setValueAtTime(freq, now + idx * 0.07)
            g.gain.setValueAtTime(0.14, now + idx * 0.07)
            g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.07 + 0.28)
            osc.connect(g)
            g.connect(ctx.destination)
            osc.start(now + idx * 0.07)
            osc.stop(now + idx * 0.07 + 0.3)
          })
        }
      } catch {
        // Ignore audio errors
      }
    },
    [soundEnabled],
  )

  const handleDispense = (times: number) => {
    if (isDispensing || remainingSpecs.length === 0) return
    setIsDispensing(true)
    setCrankAngle((a) => a + 360)
    playSound('ratchet')

    dispenseTimerRef.current = window.setTimeout(() => {
      dispenseTimerRef.current = null
      const localConsumed = { ...consumedMap }
      const drawn: PullRecord[] = []
      const nowStr = new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })

      for (let i = 0; i < times; i++) {
        const pool = specs
          .map((s) => ({
            ...s,
            weight:
              mode === 'finite'
                ? Math.max(0, s.count - (localConsumed[s.id] ?? 0))
                : s.count,
          }))
          .filter((s) => s.weight > 0)

        const totalWeight = pool.reduce((sum, s) => sum + s.weight, 0)
        if (totalWeight <= 0) break

        let pick = secureRandomInt(totalWeight)
        let chosen = pool[0]
        for (const item of pool) {
          if (pick < item.weight) {
            chosen = item
            break
          }
          pick -= item.weight
        }

        if (mode === 'finite') {
          localConsumed[chosen.id] = (localConsumed[chosen.id] ?? 0) + 1
        }

        drawn.push({
          id: nextIdRef.current++,
          label: chosen.label,
          rarity: chosen.rarity,
          color: chosen.color,
          time: nowStr,
        })
      }

      if (mode === 'finite') {
        setConsumedMap(localConsumed)
      }
      const reversedDrawn = [...drawn].reverse()
      setLatestBatch(drawn)
      setHistory((prev) => [...reversedDrawn, ...prev])
      setIsDispensing(false)
      playSound(drawn.some((d) => d.rarity === 'SSR') ? 'ssr' : 'drop')
    }, 520)
  }

  const handleRefill = () => {
    cancelDispense()
    setConsumedMap({})
    setLatestBatch([])
  }

  const applyPreset = (sample: string, targetMode: PoolMode) => {
    cancelDispense()
    setMode(targetMode)
    setRawInput(sample)
    setConsumedMap({})
    setLatestBatch([])
  }

  const ssrHits = useMemo(
    () => history.filter((h) => h.rarity === 'SSR').length,
    [history],
  )

  const markdownTable = useMemo(() => {
    if (history.length === 0) return ''
    const header = `| ${c.colIndex} | ${c.colRarity} | ${c.colPrize} | ${c.colTime} |\n| :---: | :---: | :--- | :---: |`
    const rows = history.map(
      (r) => `| #${r.id} | ${r.rarity} | ${r.label} | ${r.time} |`,
    )
    return `${header}\n${rows.join('\n')}`
  }, [history, c])

  const handleExportCsv = () => {
    if (history.length === 0) return
    const lines = [
      'id,rarity,item,time',
      ...history.map(
        (r) =>
          `${r.id},${r.rarity},"${r.label.replaceAll('"', '""')}",${r.time}`,
      ),
    ]
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'gachapon-results.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-12">
        {/* Left: Gachapon Machine Visual */}
        <div className="space-y-4 lg:col-span-7">
          <ToolPanel
            eyebrow={c.eyebrowMachine}
            title={c.titleMachine}
            actions={
              <div className="flex items-center gap-2">
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => setSoundEnabled((s) => !s)}
                >
                  {soundEnabled ? (
                    <Volume2 className="h-3.5 w-3.5" />
                  ) : (
                    <VolumeX className="h-3.5 w-3.5" />
                  )}
                  <span>{soundEnabled ? c.soundOn : c.soundOff}</span>
                </ToolButton>
                {mode === 'finite' && (
                  <ToolButton variant="ghost" size="sm" onClick={handleRefill}>
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>{c.refillBtn}</span>
                  </ToolButton>
                )}
              </div>
            }
          >
            <div className="flex flex-col items-center gap-4">
              {/* Interactive Gachapon SVG */}
              <div className="relative flex w-full max-w-[340px] justify-center">
                <svg
                  viewBox="0 0 300 370"
                  className="h-auto w-full select-none"
                  role="img"
                  aria-label="Capsule Gachapon Machine"
                >
                  {/* Top cap */}
                  <rect
                    x="86"
                    y="10"
                    width="128"
                    height="26"
                    rx="12"
                    fill="var(--pt-accent)"
                    stroke="var(--pt-border-strong)"
                    strokeWidth="2.5"
                  />
                  <circle cx="150" cy="10" r="8" fill="var(--pt-accent-2)" />

                  {/* Glass dome */}
                  <rect
                    x="38"
                    y="32"
                    width="224"
                    height="176"
                    rx="46"
                    fill="var(--pt-surface-elevated)"
                    stroke="var(--pt-border-strong)"
                    strokeWidth="3"
                  />

                  {/* Capsules inside dome */}
                  <g
                    style={{
                      transform: isDispensing ? 'translateY(-4px) rotate(1.5deg)' : 'none',
                      transformOrigin: '150px 120px',
                      transition: 'transform 120ms ease',
                    }}
                  >
                    {globeCapsules.map((cap) => (
                      <g
                        key={cap.key}
                        transform={`translate(${cap.x}, ${cap.y}) rotate(${cap.rot})`}
                      >
                        <circle
                          r="16"
                          fill="#ffffff"
                          stroke="var(--pt-border-strong)"
                          strokeWidth="1.5"
                        />
                        <path d="M -16 0 A 16 16 0 0 1 16 0 Z" fill={cap.color} />
                        <line
                          x1="-15"
                          y1="0"
                          x2="15"
                          y2="0"
                          stroke="var(--pt-border-strong)"
                          strokeWidth="1.5"
                        />
                        <circle cx="-5" cy="-6" r="3" fill="rgba(255,255,255,0.45)" />
                      </g>
                    ))}
                  </g>

                  {/* Glass specular reflection */}
                  <path
                    d="M 62 58 Q 52 95 62 145"
                    fill="none"
                    stroke="rgba(255,255,255,0.45)"
                    strokeWidth="6"
                    strokeLinecap="round"
                  />

                  {/* Machine body */}
                  <rect
                    x="44"
                    y="202"
                    width="212"
                    height="152"
                    rx="20"
                    fill="var(--pt-accent)"
                    stroke="var(--pt-border-strong)"
                    strokeWidth="3"
                  />

                  {/* Chrome control plate */}
                  <rect
                    x="74"
                    y="218"
                    width="152"
                    height="70"
                    rx="14"
                    fill="var(--pt-surface)"
                    stroke="var(--pt-border-strong)"
                    strokeWidth="2"
                  />

                  {/* Rotary Crank (clickable) */}
                  <g
                    onClick={() => handleDispense(1)}
                    className="cursor-pointer"
                    style={{
                      transform: `rotate(${crankAngle}deg)`,
                      transformOrigin: '150px 253px',
                      transition: 'transform 480ms cubic-bezier(0.34, 1.56, 0.64, 1)',
                    }}
                  >
                    <circle
                      cx="150"
                      cy="253"
                      r="25"
                      fill="var(--pt-surface-elevated)"
                      stroke="var(--pt-border-strong)"
                      strokeWidth="2.5"
                    />
                    <rect
                      x="124"
                      y="247"
                      width="52"
                      height="12"
                      rx="6"
                      fill="var(--pt-accent-2)"
                      stroke="var(--pt-border-strong)"
                      strokeWidth="1.5"
                    />
                    <circle cx="150" cy="253" r="5" fill="var(--pt-surface)" />
                  </g>

                  {/* Dispenser chute */}
                  <rect
                    x="108"
                    y="298"
                    width="84"
                    height="44"
                    rx="10"
                    fill="var(--pt-surface-dark)"
                    stroke="var(--pt-border-strong)"
                    strokeWidth="2"
                  />

                  {/* Dropped capsule preview inside chute */}
                  {latestBatch.length > 0 && !isDispensing && (
                    <g transform="translate(150, 322)">
                      <circle r="14" fill="#ffffff" stroke="#111" strokeWidth="1.5" />
                      <path
                        d="M -14 0 A 14 14 0 0 1 14 0 Z"
                        fill={latestBatch[0].color}
                      />
                      <line x1="-13" y1="0" x2="13" y2="0" stroke="#111" strokeWidth="1.5" />
                    </g>
                  )}
                </svg>
              </div>

              {/* Action buttons */}
              <div className="flex flex-wrap justify-center gap-2">
                <ToolButton
                  variant="primary"
                  onClick={() => handleDispense(1)}
                  disabled={isDispensing || totalRemaining === 0}
                >
                  <Sparkles className="h-4 w-4" />
                  <span>{isDispensing ? c.spinningLabel : c.turnOne}</span>
                </ToolButton>

                <ToolButton
                  variant="secondary"
                  onClick={() => handleDispense(5)}
                  disabled={isDispensing || totalRemaining === 0}
                >
                  <span>{c.turnFive}</span>
                </ToolButton>
              </div>

              <p className="text-center text-xs text-[var(--pt-ink-muted)]">
                {totalRemaining === 0 ? c.emptyPoolMsg : c.crankHint}
              </p>

              {/* Revealed capsule cards */}
              {latestBatch.length > 0 && (
                <div className="w-full rounded-lg border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3">
                  <div className="pt-label mb-2">{c.latestBanner}</div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {latestBatch.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-2 rounded-md border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] px-3 py-2"
                      >
                        <div className="flex items-center gap-2.5">
                          <span
                            className="inline-block h-4 w-4 shrink-0 rounded-full border border-black/20"
                            style={{
                              background: `linear-gradient(180deg, ${item.color} 50%, #ffffff 50%)`,
                            }}
                          />
                          <span className="text-sm font-semibold text-[var(--pt-ink)]">
                            {item.label}
                          </span>
                        </div>
                        <ToolBadge
                          tone={
                            item.rarity === 'SSR'
                              ? 'accent'
                              : item.rarity === 'SR'
                                ? 'accent2'
                                : 'neutral'
                          }
                        >
                          {item.rarity}
                        </ToolBadge>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </ToolPanel>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatTile
              label={c.statRemaining}
              value={mode === 'finite' ? totalRemaining : '∞'}
            />
            <StatTile label={c.statPulled} value={history.length} />
            <StatTile label={c.statSsrCount} value={ssrHits} />
            <StatTile
              label={c.statLast}
              value={history[0] ? history[0].rarity : '—'}
            />
          </div>
        </div>

        {/* Right: Pool Editor & Presets */}
        <div className="space-y-4 lg:col-span-5">
          <ToolPanel eyebrow={c.eyebrowPool} title={c.titlePool}>
            <div className="space-y-3">
              <ToolField label={c.modeLabel}>
                <ToolSelect
                  value={mode}
                  onChange={(e) => {
                    cancelDispense()
                    setMode(e.target.value as PoolMode)
                    setConsumedMap({})
                  }}
                >
                  <option value="finite">{c.modeFinite}</option>
                  <option value="weighted">{c.modeWeighted}</option>
                </ToolSelect>
              </ToolField>

              <div className="flex flex-wrap gap-1.5">
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => applyPreset(c.sampleParty, 'finite')}
                >
                  {c.presetParty}
                </ToolButton>
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => applyPreset(c.sampleLunch, 'weighted')}
                >
                  {c.presetLunch}
                </ToolButton>
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => applyPreset(c.sampleClassroom, 'finite')}
                >
                  {c.presetClassroom}
                </ToolButton>
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => applyPreset(c.sampleGacha, 'weighted')}
                >
                  {c.presetGacha}
                </ToolButton>
              </div>

              <ToolField label={c.poolInputLabel} hint={c.poolInputHint}>
                <ToolTextarea
                  rows={8}
                  value={rawInput}
                  onChange={(e) => {
                    cancelDispense()
                    setRawInput(e.target.value)
                    setConsumedMap({})
                  }}
                  className="pt-mono text-xs"
                />
              </ToolField>

              {/* Live probability / stock breakdown */}
              <div className="space-y-1.5 rounded-lg border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3">
                {remainingSpecs.map((item) => {
                  const pct =
                    totalRemaining > 0
                      ? ((item.remaining / totalRemaining) * 100).toFixed(1)
                      : '0.0'
                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex items-center gap-2 truncate">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: item.color }}
                        />
                        <span className="truncate text-[var(--pt-ink)]">
                          {item.label}
                        </span>
                      </div>
                      <span className="pt-mono shrink-0 text-[var(--pt-ink-muted)]">
                        {item.remaining} ({pct}%)
                      </span>
                    </div>
                  )
                })}
              </div>
            </div>
          </ToolPanel>
        </div>
      </div>

      {/* Audit Log */}
      <ToolPanel
        eyebrow={c.eyebrowLog}
        title={c.titleLog}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <CopyButton value={markdownTable} label={c.copyMd} />
            <ToolButton
              variant="ghost"
              size="sm"
              onClick={handleExportCsv}
              disabled={history.length === 0}
            >
              <Download className="h-3.5 w-3.5" />
              <span>{c.exportCsv}</span>
            </ToolButton>
            <ToolButton
              variant="ghost"
              size="sm"
              onClick={() => setHistory([])}
              disabled={history.length === 0}
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{c.clearLog}</span>
            </ToolButton>
          </div>
        }
      >
        {history.length === 0 ? (
          <p className="text-xs text-[var(--pt-ink-muted)]">{c.noLog}</p>
        ) : (
          <div className="max-h-64 overflow-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--pt-border)] text-[var(--pt-ink-muted)]">
                  <th className="py-2 pr-3">{c.colIndex}</th>
                  <th className="py-2 pr-3">{c.colRarity}</th>
                  <th className="py-2 pr-3">{c.colPrize}</th>
                  <th className="py-2">{c.colTime}</th>
                </tr>
              </thead>
              <tbody>
                {history.map((row) => (
                  <tr
                    key={row.id}
                    className="border-b border-[var(--pt-border-subtle)]"
                  >
                    <td className="pt-mono py-2 pr-3 text-[var(--pt-ink-muted)]">
                      #{row.id}
                    </td>
                    <td className="py-2 pr-3">
                      <ToolBadge
                        tone={
                          row.rarity === 'SSR'
                            ? 'accent'
                            : row.rarity === 'SR'
                              ? 'accent2'
                              : 'neutral'
                        }
                      >
                        {row.rarity}
                      </ToolBadge>
                    </td>
                    <td className="py-2 pr-3 font-medium text-[var(--pt-ink)]">
                      {row.label}
                    </td>
                    <td className="pt-mono py-2 text-[var(--pt-ink-muted)]">
                      {row.time}
                    </td>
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
