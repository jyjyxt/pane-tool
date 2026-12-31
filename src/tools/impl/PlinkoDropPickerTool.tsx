import {
  Download,
  ListOrdered,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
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
  ToolSelect,
  ToolTextarea,
  cn,
} from '#/components/ui/Primitives'
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { exportTextFile, randomFloat } from '#/tools/random/randomEngine'
import {
  playWheelTickSound,
  playWinFanfareSound,
} from '#/tools/random/randomSound'
import { isTypingTarget } from '#/tools/time/timeFormat'

type PresetKey = 'prizes' | 'lunch' | 'galton' | 'dares'

interface BallAnim {
  id: number
  /** Pre-computed horizontal path index (0..rows) at each peg row */
  path: number[]
  rowFloat: number
  speed: number
  slotIndex: number
  color: string
  lastRowSound: number
}

const BALL_COLORS = [
  '#e11d48',
  '#2563eb',
  '#059669',
  '#d97706',
  '#7c3aed',
  '#0891b2',
  '#db2777',
]

function binomialProb(n: number, k: number, p: number): number {
  if (k < 0 || k > n) return 0
  let coeff = 1
  const m = Math.min(k, n - k)
  for (let i = 1; i <= m; i++) {
    coeff = (coeff * (n - m + i)) / i
  }
  return coeff * p ** k * (1 - p) ** (n - k)
}

function generateBallPath(rows: number, rightBias: number): { path: number[]; slotIndex: number } {
  const path: number[] = [0]
  let rightCount = 0
  for (let r = 0; r < rows; r++) {
    if (randomFloat() < rightBias) rightCount++
    path.push(rightCount)
  }
  return { path, slotIndex: rightCount }
}

const PRESETS: Record<LocaleId, Record<PresetKey, { rows: number; slots: string[] }>> = {
  en: {
    prizes: {
      rows: 6,
      slots: ['10× Jackpot', '2× Bonus', '0.5×', 'Try Again', '0.5×', '2× Bonus', '10× Jackpot'],
    },
    lunch: {
      rows: 5,
      slots: ['Sushi', 'Ramen', 'Tacos', 'Pizza', 'Burgers', 'Salad Bowl'],
    },
    galton: {
      rows: 8,
      slots: ['0', '1', '2', '3', '4', '5', '6', '7', '8'],
    },
    dares: {
      rows: 4,
      slots: ['Sing Chorus', 'Tell Joke', 'Safe!', '10 Squats', 'Pick Next'],
    },
  },
  'zh-CN': {
    prizes: {
      rows: 6,
      slots: ['10倍大奖', '2倍奖励', '再来一次', '谢谢参与', '再来一次', '2倍奖励', '10倍大奖'],
    },
    lunch: {
      rows: 5,
      slots: ['火锅', '拉面', '烧烤', '披萨', '汉堡', '轻食沙拉'],
    },
    galton: {
      rows: 8,
      slots: ['0', '1', '2', '3', '4', '5', '6', '7', '8'],
    },
    dares: {
      rows: 4,
      slots: ['唱一段歌', '讲个冷笑话', '安全过关!', '10个深蹲', '指定下一位'],
    },
  },
  ja: {
    prizes: {
      rows: 6,
      slots: ['10倍大当り', '2倍賞', 'もう1回', 'ハズレ', 'もう1回', '2倍賞', '10倍大当り'],
    },
    lunch: {
      rows: 5,
      slots: ['寿司', 'ラーメン', 'カレー', 'ピザ', '焼肉', 'カフェ定食'],
    },
    galton: {
      rows: 8,
      slots: ['0', '1', '2', '3', '4', '5', '6', '7', '8'],
    },
    dares: {
      rows: 4,
      slots: ['1フレーズ歌う', '一発ギャグ', 'セーフ!', 'スクワット10回', '次の人を指名'],
    },
  },
}

interface CopyBundle {
  presetNames: Record<PresetKey, string>
  drop1Btn: string
  drop10Btn: string
  drop100FastBtn: string
  clearStatsBtn: string
  editSlotsBtn: string
  settingsBtn: string
  rowsLabel: string
  biasLabel: string
  soundOn: string
  soundOff: string
  dropsCount: (n: number) => string
  topLabel: (slot: string, hits: number) => string
  distTitle: string
  colSlot: string
  colCount: string
  colActual: string
  colTheory: string
  slotsTitle: string
  slotsHint: string
  copyMd: string
  exportCsv: string
  shortcutHint: string
}

const COPY: Record<LocaleId, CopyBundle> = {
  en: {
    presetNames: {
      prizes: 'Prizes',
      lunch: 'Lunch',
      galton: 'Galton',
      dares: 'Prompts',
    },
    drop1Btn: 'Drop 1 Ball',
    drop10Btn: 'Drop 10',
    drop100FastBtn: 'Sim +100',
    clearStatsBtn: 'Reset',
    editSlotsBtn: 'Edit Slots',
    settingsBtn: 'Board Settings',
    rowsLabel: 'Peg Rows (Slots = Rows + 1)',
    biasLabel: 'Right-Bounce Bias',
    soundOn: 'Sound On',
    soundOff: 'Muted',
    dropsCount: (n) => `${n} drops`,
    topLabel: (slot, hits) => `Top: ${slot} (${hits})`,
    distTitle: 'Empirical vs Theoretical Binomial Distribution',
    colSlot: 'Slot',
    colCount: 'Hits',
    colActual: 'Actual %',
    colTheory: 'Theory %',
    slotsTitle: 'Bottom Slot Labels (1 per line)',
    slotsHint: 'Editing lines automatically adjusts slot labels left-to-right.',
    copyMd: 'Copy Markdown',
    exportCsv: 'Export CSV',
    shortcutHint: 'Space = Drop 1 Ball · CSPRNG peg bounces · Live binomial histogram',
  },
  'zh-CN': {
    presetNames: {
      prizes: '弹珠奖池',
      lunch: '今天吃什么',
      galton: '高尔顿板',
      dares: '聚会挑战',
    },
    drop1Btn: '投 1 颗球',
    drop10Btn: '连投 10 颗',
    drop100FastBtn: '瞬时 +100',
    clearStatsBtn: '清空',
    editSlotsBtn: '编辑槽位',
    settingsBtn: '钉板设置',
    rowsLabel: '钉子行数（底部槽位 = 行数 + 1）',
    biasLabel: '向右弹跳概率 (p)',
    soundOn: '音效开',
    soundOff: '静音',
    dropsCount: (n) => `已落 ${n} 球`,
    topLabel: (slot, hits) => `最高频: ${slot} (${hits})`,
    distTitle: '实测频次 vs 理论二项分布对比',
    colSlot: '底部槽位',
    colCount: '落球数',
    colActual: '实测占比',
    colTheory: '理论概率',
    slotsTitle: '底部槽位文案（每行一个，从左到右）',
    slotsHint: '按从左到右顺序对应每个落槽，不足时自动补全编号。',
    copyMd: '复制 Markdown',
    exportCsv: '导出 CSV',
    shortcutHint: 'Space = 投 1 颗球 · Web Crypto 随机弹跳 · 实时对比二项分布',
  },
  ja: {
    presetNames: {
      prizes: '景品',
      lunch: 'ランチ',
      galton: 'ゴルトン',
      dares: 'お題',
    },
    drop1Btn: '1球ドロップ',
    drop10Btn: '10球連続',
    drop100FastBtn: '+100 高速',
    clearStatsBtn: 'リセット',
    editSlotsBtn: 'スロット編集',
    settingsBtn: 'ボード設定',
    rowsLabel: 'ピンの段数（スロット数 = 段数 + 1）',
    biasLabel: '右分岐確率 (p)',
    soundOn: '効果音オン',
    soundOff: 'ミュート',
    dropsCount: (n) => `${n} 球`,
    topLabel: (slot, hits) => `最多: ${slot} (${hits})`,
    distTitle: '実測値 vs 理論二項分布テーブル',
    colSlot: 'スロット',
    colCount: '回数',
    colActual: '実測 %',
    colTheory: '理論 %',
    slotsTitle: '下部スロットラベル（1行1スロット）',
    slotsHint: '行を追加・編集するとボード下部のスロット名が即座に反映されます。',
    copyMd: 'Markdown コピー',
    exportCsv: 'CSV 書き出し',
    shortcutHint: 'Space = 1球ドロップ · 暗号論的乱数ピン分岐 · リアルタイム二項分布',
  },
}

export function PlinkoDropPickerTool() {
  const { locale } = useI18n()
  const copy = useLocalizedCopy(COPY)

  const [activePreset, setActivePreset] = useState<PresetKey | null>('prizes')
  const [rows, setRows] = useState(6)
  const [rightBias, setRightBias] = useState(0.5)
  const [slotsText, setSlotsText] = useState(() => PRESETS.en.prizes.slots.join('\n'))
  const [soundEnabled, setSoundEnabled] = useState(true)
  const [showSlots, setShowSlots] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const [counts, setCounts] = useState<number[]>(() => new Array(7).fill(0))
  const [lastSlot, setLastSlot] = useState<number | null>(null)

  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const ballsRef = useRef<BallAnim[]>([])
  const nextBallIdRef = useRef(1)
  const rafRef = useRef<number | null>(null)
  const soundRef = useRef(soundEnabled)
  const rowsRef = useRef(rows)
  const countsRef = useRef(counts)
  const didSyncLocaleRef = useRef(false)

  soundRef.current = soundEnabled
  rowsRef.current = rows
  countsRef.current = counts

  useEffect(() => {
    if (!didSyncLocaleRef.current) {
      didSyncLocaleRef.current = true
      if (locale !== 'en') {
        const p = PRESETS[locale].prizes
        setRows(p.rows)
        setSlotsText(p.slots.join('\n'))
        setCounts(new Array(p.rows + 1).fill(0))
      }
    }
  }, [locale])

  const slotCount = rows + 1

  const slotLabels = useMemo(() => {
    const raw = slotsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
    return Array.from({ length: slotCount }, (_, i) => raw[i] ?? `#${i + 1}`)
  }, [slotCount, slotsText])

  const slotLabelsRef = useRef(slotLabels)
  slotLabelsRef.current = slotLabels

  const totalLanded = useMemo(() => counts.reduce((a, b) => a + b, 0), [counts])

  const theoreticalProbs = useMemo(
    () => Array.from({ length: slotCount }, (_, k) => binomialProb(rows, k, rightBias)),
    [rightBias, rows, slotCount],
  )

  const drawFrame = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const dpr = window.devicePixelRatio || 1
    const w = canvas.clientWidth || 760
    const h = canvas.clientHeight || 420
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

    const style = getComputedStyle(canvas)
    const accent = style.getPropertyValue('--pt-accent').trim() || '#e11d48'
    const ink = style.getPropertyValue('--pt-ink').trim() || '#18181b'
    const inkMuted = style.getPropertyValue('--pt-ink-muted').trim() || '#71717a'
    const border = style.getPropertyValue('--pt-border').trim() || '#d4d4d8'
    const surface = style.getPropertyValue('--pt-surface-elevated').trim() || '#ffffff'

    ctx.clearRect(0, 0, w, h)

    const curRows = rowsRef.current
    const curSlots = curRows + 1
    const topPad = 30
    const slotAreaH = 82
    const pegAreaH = h - topPad - slotAreaH - 18
    const rowGap = pegAreaH / Math.max(1, curRows)
    const colGap = Math.min(64, (w - 64) / Math.max(1, curSlots))

    const pegPos = (r: number, c: number) => {
      const pegsInRow = r + 1
      const rowWidth = (pegsInRow - 1) * colGap
      const x = w / 2 - rowWidth / 2 + c * colGap
      const y = topPad + r * rowGap
      return { x, y }
    }

    const slotCenterX = (s: number) => {
      const totalW = (curSlots - 1) * colGap
      return w / 2 - totalW / 2 + s * colGap
    }

    // Draw pegs
    for (let r = 0; r < curRows; r++) {
      for (let c = 0; c <= r; c++) {
        const { x, y } = pegPos(r, c)
        ctx.beginPath()
        ctx.arc(x, y, 4.2, 0, Math.PI * 2)
        ctx.fillStyle = inkMuted
        ctx.fill()
      }
    }

    // Draw bottom slots + mini histogram bars
    const curCounts = countsRef.current
    const maxHit = Math.max(1, ...curCounts)
    const slotTop = h - slotAreaH
    const slotW = Math.max(24, colGap - 6)

    for (let s = 0; s < curSlots; s++) {
      const cx = slotCenterX(s)
      const x = cx - slotW / 2
      const hit = curCounts[s] ?? 0
      const ratio = hit / maxHit

      // Slot box
      ctx.fillStyle = surface
      ctx.strokeStyle = border
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.roundRect(x, slotTop, slotW, slotAreaH - 10, 6)
      ctx.fill()
      ctx.stroke()

      // Fill bar proportional to hits
      if (hit > 0) {
        const barH = Math.max(4, ratio * (slotAreaH - 36))
        ctx.fillStyle = accent
        ctx.globalAlpha = 0.28
        ctx.fillRect(x + 2, slotTop + slotAreaH - 12 - barH, slotW - 4, barH)
        ctx.globalAlpha = 1
      }

      // Label
      const label = slotLabelsRef.current[s] ?? `#${s + 1}`
      const short = label.length > 7 ? `${label.slice(0, 6)}…` : label
      ctx.fillStyle = ink
      ctx.font = `700 ${curSlots > 9 ? 10 : 11}px ui-sans-serif, system-ui, sans-serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(short, cx, slotTop + 16)

      ctx.fillStyle = inkMuted
      ctx.font = '600 10px ui-monospace, monospace'
      ctx.fillText(String(hit), cx, slotTop + slotAreaH - 22)
    }

    // Draw active animated balls
    for (const ball of ballsRef.current) {
      const clampedRow = Math.max(0, Math.min(curRows, ball.rowFloat))
      const r0 = Math.floor(clampedRow)
      const frac = clampedRow - r0
      const r1 = Math.min(curRows, r0 + 1)

      const x0 =
        r0 === 0
          ? w / 2
          : w / 2 - (r0 * colGap) / 2 + ball.path[r0] * colGap
      const y0 = topPad + r0 * rowGap - 10

      const x1 =
        r1 === curRows
          ? slotCenterX(ball.slotIndex)
          : w / 2 - (r1 * colGap) / 2 + ball.path[r1] * colGap
      const y1 = r1 === curRows ? slotTop + 6 : topPad + r1 * rowGap - 10

      // Parabolic arc bounce feel between peg rows
      const easeX = frac < 0.5 ? 2 * frac * frac : 1 - ((-2 * frac + 2) ** 2) / 2
      const bx = x0 + (x1 - x0) * easeX
      const arcLift = Math.sin(frac * Math.PI) * 9
      const by = y0 + (y1 - y0) * frac - arcLift

      ctx.beginPath()
      ctx.arc(bx, by, 7.5, 0, Math.PI * 2)
      ctx.fillStyle = ball.color
      ctx.fill()
      ctx.lineWidth = 2
      ctx.strokeStyle = '#ffffff'
      ctx.stroke()
    }
  }, [])

  // Animation loop
  useEffect(() => {
    let lastTs = performance.now()
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000)
      lastTs = now

      if (ballsRef.current.length > 0) {
        const curRows = rowsRef.current
        const landed: number[] = []
        const remaining: BallAnim[] = []

        for (const ball of ballsRef.current) {
          ball.rowFloat += ball.speed * dt
          const rowInt = Math.floor(ball.rowFloat)
          if (rowInt > ball.lastRowSound && rowInt <= curRows) {
            ball.lastRowSound = rowInt
            if (soundRef.current && ballsRef.current.length <= 8) {
              playWheelTickSound(false, 0.25 + (rowInt / Math.max(1, curRows)) * 0.6)
            }
          }
          if (ball.rowFloat >= curRows) {
            landed.push(ball.slotIndex)
          } else {
            remaining.push(ball)
          }
        }

        ballsRef.current = remaining
        if (landed.length > 0) {
          setCounts((prev) => {
            const next = [...prev]
            for (const s of landed) {
              if (s >= 0 && s < next.length) next[s]++
            }
            return next
          })
          setLastSlot(landed[landed.length - 1])
          if (soundRef.current && landed.length <= 2) {
            playWinFanfareSound(false)
          }
        }
      }

      drawFrame()
      rafRef.current = requestAnimationFrame(loop)
    }

    rafRef.current = requestAnimationFrame(loop)
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
    }
  }, [drawFrame])

  const dropAnimated = useCallback(
    (n: number) => {
      for (let i = 0; i < n; i++) {
        const { path, slotIndex } = generateBallPath(rows, rightBias)
        ballsRef.current.push({
          id: nextBallIdRef.current++,
          path,
          rowFloat: -i * 0.35,
          speed: 4.8 + randomFloat() * 0.9,
          slotIndex,
          color: BALL_COLORS[nextBallIdRef.current % BALL_COLORS.length],
          lastRowSound: -1,
        })
      }
    },
    [rightBias, rows],
  )

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isTypingTarget(event.target) || event.metaKey || event.ctrlKey || event.altKey) {
        return
      }
      if (event.code === 'Space') {
        event.preventDefault()
        dropAnimated(1)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [dropAnimated])

  const simulateInstant = (n: number) => {
    const adds = new Array(slotCount).fill(0)
    let latest = 0
    for (let i = 0; i < n; i++) {
      const { slotIndex } = generateBallPath(rows, rightBias)
      adds[slotIndex]++
      latest = slotIndex
    }
    setCounts((prev) => prev.map((v, idx) => v + (adds[idx] ?? 0)))
    setLastSlot(latest)
  }

  const handleRowsChange = (nextRows: number) => {
    ballsRef.current = []
    setActivePreset(null)
    setRows(nextRows)
    setCounts(new Array(nextRows + 1).fill(0))
    setLastSlot(null)
  }

  const handleApplyPreset = (key: PresetKey) => {
    const p = PRESETS[locale][key]
    ballsRef.current = []
    setActivePreset(key)
    setRows(p.rows)
    setRightBias(0.5)
    setSlotsText(p.slots.join('\n'))
    setCounts(new Array(p.rows + 1).fill(0))
    setLastSlot(null)
  }

  const topSlotIdx = useMemo(() => {
    if (totalLanded === 0) return -1
    let best = 0
    for (let i = 1; i < counts.length; i++) {
      if (counts[i] > counts[best]) best = i
    }
    return best
  }, [counts, totalLanded])

  const markdownTable = useMemo(() => {
    const header = `| ${copy.colSlot} | ${copy.colCount} | ${copy.colActual} | ${copy.colTheory} |\n| --- | ---: | ---: | ---: |`
    const body = slotLabels
      .map((label, i) => {
        const hit = counts[i] ?? 0
        const actualPct = totalLanded > 0 ? ((hit / totalLanded) * 100).toFixed(1) : '0.0'
        const theoryPct = (theoreticalProbs[i] * 100).toFixed(2)
        return `| ${label} | ${hit} | ${actualPct}% | ${theoryPct}% |`
      })
      .join('\n')
    return `${header}\n${body}`
  }, [copy.colActual, copy.colCount, copy.colSlot, copy.colTheory, counts, slotLabels, theoreticalProbs, totalLanded])

  const handleExportCsv = () => {
    const esc = (s: string) => `"${s.replaceAll('"', '""')}"`
    const lines = [
      [copy.colSlot, copy.colCount, copy.colActual, copy.colTheory].map(esc).join(','),
      ...slotLabels.map((label, i) => {
        const hit = counts[i] ?? 0
        const actualPct = totalLanded > 0 ? ((hit / totalLanded) * 100).toFixed(2) : '0.00'
        const theoryPct = (theoreticalProbs[i] * 100).toFixed(2)
        return [label, String(hit), `${actualPct}%`, `${theoryPct}%`].map(esc).join(',')
      }),
    ]
    exportTextFile('plinko-distribution.csv', lines.join('\n'), 'text/csv;charset=utf-8')
  }

  return (
    <div className="flex flex-1 flex-col gap-3">
      {/* Primary Interactive Plinko Stage */}
      <ToolPanel className="lg:flex lg:min-h-[calc(100svh-12.5rem)] lg:flex-col">
        {/* Single-Row Studio Control Bar */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] pb-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="inline-flex items-center rounded-[var(--pt-radius-pill)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-0.5">
              {(['prizes', 'lunch', 'galton', 'dares'] as PresetKey[]).map((key) => {
                const active = activePreset === key
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleApplyPreset(key)}
                    className={cn(
                      'cursor-pointer rounded-[var(--pt-radius-pill)] px-2.5 py-1 text-xs font-semibold transition-colors',
                      active
                        ? 'bg-[var(--pt-ink)] text-[var(--pt-surface-elevated)]'
                        : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                    )}
                  >
                    {copy.presetNames[key]}
                  </button>
                )
              })}
            </div>

            <ToolBadge tone="neutral">
              <span className="pt-mono tabular-nums">{copy.dropsCount(totalLanded)}</span>
            </ToolBadge>
            {topSlotIdx >= 0 && (
              <ToolBadge tone="accent2">
                {copy.topLabel(slotLabels[topSlotIdx] ?? `#${topSlotIdx + 1}`, counts[topSlotIdx])}
              </ToolBadge>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <ToolButton
              variant={showSlots ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => {
                setShowSlots((v) => !v)
                setShowSettings(false)
              }}
            >
              <ListOrdered className="h-3.5 w-3.5" />
              <span>{copy.editSlotsBtn}</span>
            </ToolButton>
            <ToolButton
              variant={showSettings ? 'primary' : 'ghost'}
              size="sm"
              onClick={() => {
                setShowSettings((v) => !v)
                setShowSlots(false)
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
            <ToolButton
              variant="ghost"
              size="sm"
              onClick={() => {
                ballsRef.current = []
                setCounts(new Array(slotCount).fill(0))
                setLastSlot(null)
              }}
              aria-label={copy.clearStatsBtn}
              title={copy.clearStatsBtn}
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </ToolButton>
          </div>
        </div>

        {/* Collapsible Board Settings Tray */}
        {showSettings && (
          <div className="mb-3 grid gap-3 rounded-[var(--pt-radius-card)] border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-3 sm:grid-cols-2">
            <ToolField label={copy.rowsLabel}>
              <ToolSelect
                size="sm"
                className="w-auto max-w-full"
                value={String(rows)}
                onChange={(e) => handleRowsChange(Number(e.target.value))}
              >
                {[4, 5, 6, 7, 8, 9, 10, 11, 12].map((r) => (
                  <option key={r} value={String(r)}>
                    {r} rows ({r + 1} slots)
                  </option>
                ))}
              </ToolSelect>
            </ToolField>

            <ToolField
              label={`${copy.biasLabel}: ${(rightBias * 100).toFixed(0)}% (μ = ${(rows * rightBias).toFixed(2)})`}
            >
              <input
                type="range"
                min={0.15}
                max={0.85}
                step={0.05}
                value={rightBias}
                onChange={(e) => setRightBias(Number(e.target.value))}
                className="mt-1.5 w-full accent-[var(--pt-accent)]"
              />
            </ToolField>
          </div>
        )}

        {/* Collapsible Slot Labels Drawer */}
        {showSlots && (
          <div className="mb-3 rounded-[var(--pt-radius-card)] border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-3">
            <ToolField label={copy.slotsTitle} hint={copy.slotsHint}>
              <ToolTextarea
                rows={6}
                value={slotsText}
                onChange={(e) => {
                  setActivePreset(null)
                  setSlotsText(e.target.value)
                }}
                className="pt-mono text-xs"
              />
            </ToolField>
          </div>
        )}

        {/* Centerpiece: Responsive Plinko Canvas + Primary Drop Controls */}
        <div className="flex flex-col items-center gap-3 py-1 lg:my-auto">
          <div className="w-full max-w-[min(860px,calc((100svh-24rem)*1.85))]">
            <canvas
              ref={canvasRef}
              className="h-[340px] w-full rounded-[var(--pt-radius-card)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] lg:h-[clamp(290px,calc(100svh-24rem),450px)]"
            />
          </div>

          <div className="flex min-h-[40px] flex-wrap items-center justify-center gap-2">
            <ToolButton variant="primary" onClick={() => dropAnimated(1)}>
              <Play className="h-3.5 w-3.5" />
              <span>{copy.drop1Btn}</span>
            </ToolButton>
            <ToolButton variant="secondary" onClick={() => dropAnimated(10)}>
              <Play className="h-3.5 w-3.5" />
              <span>{copy.drop10Btn}</span>
            </ToolButton>
            <ToolButton variant="ghost" size="sm" onClick={() => simulateInstant(100)}>
              <Sparkles className="h-3.5 w-3.5" />
              <span>{copy.drop100FastBtn}</span>
            </ToolButton>
            {lastSlot !== null && (
              <ToolBadge tone="accent">
                {slotLabels[lastSlot] ?? `#${lastSlot + 1}`}
              </ToolBadge>
            )}
          </div>
        </div>
      </ToolPanel>

      {/* Externalized Shortcut & Physics Hint */}
      <p className="px-1 text-center pt-mono text-xs text-[var(--pt-ink-muted)]">
        {copy.shortcutHint}
      </p>

      {/* Empirical vs Theoretical Binomial Distribution (shown once balls land) */}
      {totalLanded > 0 && (
        <ToolPanel
          title={copy.distTitle}
          actions={
            <div className="flex items-center gap-2">
              <CopyButton value={markdownTable} label={copy.copyMd} />
              <ToolButton variant="ghost" size="sm" onClick={handleExportCsv}>
                <Download className="h-3.5 w-3.5" />
                <span>{copy.exportCsv}</span>
              </ToolButton>
            </div>
          }
        >
          <div className="max-h-[300px] overflow-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--pt-border)]">
                  <th className="py-1.5 pr-2 pt-label">{copy.colSlot}</th>
                  <th className="py-1.5 px-2 text-right pt-label">{copy.colCount}</th>
                  <th className="py-1.5 px-2 text-right pt-label">{copy.colActual}</th>
                  <th className="py-1.5 pl-2 text-right pt-label">{copy.colTheory}</th>
                </tr>
              </thead>
              <tbody>
                {slotLabels.map((label, idx) => {
                  const hit = counts[idx] ?? 0
                  const actualPct = totalLanded > 0 ? (hit / totalLanded) * 100 : 0
                  const theoryPct = theoreticalProbs[idx] * 100
                  return (
                    <tr key={idx} className="border-b border-[var(--pt-border)]/50">
                      <td className="py-1.5 pr-2 font-semibold text-[var(--pt-ink)]">
                        <ToolBadge tone={lastSlot === idx ? 'accent' : 'neutral'}>{label}</ToolBadge>
                      </td>
                      <td className="py-1.5 px-2 text-right pt-mono">{hit}</td>
                      <td className="py-1.5 px-2 text-right pt-mono font-semibold text-[var(--pt-accent)]">
                        {actualPct.toFixed(1)}%
                      </td>
                      <td className="py-1.5 pl-2 text-right pt-mono text-[var(--pt-ink-muted)]">
                        {theoryPct.toFixed(2)}%
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </ToolPanel>
      )}
    </div>
  )
}
