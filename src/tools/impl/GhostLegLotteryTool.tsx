import {
  Download,
  Play,
  Plus,
  RotateCcw,
  Shuffle,
  SlidersHorizontal,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  CopyButton,
  ToolBadge,
  ToolButton,
  ToolInput,
  ToolPanel,
  ToolToggle,
  cn,
} from '#/components/ui/Primitives'
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { exportTextFile, randomInt, shuffleArray } from '#/tools/random/randomEngine'
import {
  playWheelTickSound,
  playWinFanfareSound,
} from '#/tools/random/randomSound'

type PresetKey = 'coffee' | 'prizes' | 'chores' | 'teams'
type DensityLevel = 'low' | 'medium' | 'high'

interface Rung {
  id: string
  /** Connects lane `col` and `col + 1` (0-indexed) */
  col: number
  /** Normalized vertical coordinate in (0.08, 0.92) */
  y: number
}

interface LadderSegment {
  x1: number
  y1: number
  x2: number
  y2: number
  length: number
}

interface TracePath {
  startIndex: number
  endIndex: number
  points: Array<{ x: number; y: number }>
  segments: LadderSegment[]
  totalLength: number
  rungsCrossed: number
}

const LANE_COLORS = [
  '#e11d48',
  '#2563eb',
  '#059669',
  '#d97706',
  '#7c3aed',
  '#0891b2',
  '#db2777',
  '#65a30d',
  '#ea580c',
  '#4f46e5',
  '#0d9488',
  '#9333ea',
]

const SVG_W = 860
const SVG_H = 440
const PAD_X = 64
const TOP_Y = 58
const BOT_Y = 382

function laneX(index: number, count: number): number {
  if (count <= 1) return SVG_W / 2
  const usable = SVG_W - PAD_X * 2
  return PAD_X + (usable * index) / (count - 1)
}

function normToY(yNorm: number): number {
  return TOP_Y + yNorm * (BOT_Y - TOP_Y)
}

function generateRungs(count: number, density: DensityLevel): Rung[] {
  if (count < 2) return []
  const factor = density === 'low' ? 1.8 : density === 'medium' ? 3.2 : 4.8
  const target = Math.max(count, Math.round((count - 1) * factor))
  const rungs: Rung[] = []
  const minSameColGap = 0.065
  const minAdjColGap = 0.032

  // Ensure every adjacent lane gap gets at least one rung for fair mixing
  for (let col = 0; col < count - 1; col++) {
    for (let attempt = 0; attempt < 30; attempt++) {
      const y = 0.09 + (randomInt(0, 820) / 1000)
      const clash = rungs.some(
        (r) =>
          (r.col === col && Math.abs(r.y - y) < minSameColGap) ||
          (Math.abs(r.col - col) === 1 && Math.abs(r.y - y) < minAdjColGap),
      )
      if (!clash) {
        rungs.push({ id: `r-${col}-${Math.round(y * 10000)}-${rungs.length}`, col, y })
        break
      }
    }
  }

  let attempts = 0
  while (rungs.length < target && attempts < target * 25) {
    attempts++
    const col = randomInt(0, count - 2)
    const y = 0.08 + (randomInt(0, 840) / 1000)
    const clash = rungs.some(
      (r) =>
        (r.col === col && Math.abs(r.y - y) < minSameColGap) ||
        (Math.abs(r.col - col) === 1 && Math.abs(r.y - y) < minAdjColGap),
    )
    if (!clash) {
      rungs.push({ id: `r-${col}-${Math.round(y * 10000)}-${rungs.length}`, col, y })
    }
  }

  return rungs.sort((a, b) => a.y - b.y)
}

function traceLadder(startIndex: number, count: number, rungs: readonly Rung[]): TracePath {
  const sorted = [...rungs].sort((a, b) => a.y - b.y)
  let col = startIndex
  let curY = TOP_Y
  const points: Array<{ x: number; y: number }> = [{ x: laneX(col, count), y: curY }]
  let rungsCrossed = 0

  for (const r of sorted) {
    const ry = normToY(r.y)
    if (r.col === col) {
      points.push({ x: laneX(col, count), y: ry })
      col = col + 1
      points.push({ x: laneX(col, count), y: ry })
      curY = ry
      rungsCrossed++
    } else if (r.col === col - 1) {
      points.push({ x: laneX(col, count), y: ry })
      col = col - 1
      points.push({ x: laneX(col, count), y: ry })
      curY = ry
      rungsCrossed++
    }
  }

  points.push({ x: laneX(col, count), y: BOT_Y })

  const segments: LadderSegment[] = []
  let totalLength = 0
  for (let i = 0; i < points.length - 1; i++) {
    const p1 = points[i]
    const p2 = points[i + 1]
    const len = Math.hypot(p2.x - p1.x, p2.y - p1.y)
    if (len > 0) {
      segments.push({ x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, length: len })
      totalLength += len
    }
  }

  return {
    startIndex,
    endIndex: col,
    points,
    segments,
    totalLength,
    rungsCrossed,
  }
}

function getPointAlongPath(trace: TracePath, progress: number): {
  x: number
  y: number
  polyline: string
} {
  const clamped = Math.max(0, Math.min(1, progress))
  const targetLen = trace.totalLength * clamped
  const pts: Array<{ x: number; y: number }> = [trace.points[0]]
  let acc = 0
  let curX = trace.points[0].x
  let curY = trace.points[0].y

  for (const seg of trace.segments) {
    if (acc + seg.length <= targetLen) {
      pts.push({ x: seg.x2, y: seg.y2 })
      acc += seg.length
      curX = seg.x2
      curY = seg.y2
    } else {
      const rem = targetLen - acc
      const ratio = seg.length > 0 ? rem / seg.length : 0
      curX = seg.x1 + (seg.x2 - seg.x1) * ratio
      curY = seg.y1 + (seg.y2 - seg.y1) * ratio
      pts.push({ x: curX, y: curY })
      break
    }
  }

  return {
    x: curX,
    y: curY,
    polyline: pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' '),
  }
}

interface PresetDef {
  players: string[]
  outcomes: string[]
}

const PRESETS_BY_LOCALE: Record<LocaleId, Record<PresetKey, PresetDef>> = {
  en: {
    coffee: {
      players: ['Alex', 'Maya', 'Sam', 'Kai', 'Noah'],
      outcomes: ['Safe', 'Safe', 'Buys Coffee!', 'Safe', 'Brings Donuts'],
    },
    prizes: {
      players: ['Player 1', 'Player 2', 'Player 3', 'Player 4', 'Player 5', 'Player 6'],
      outcomes: ['Grand Prize', 'Try Again', '$20 Gift Card', 'Try Again', 'Mystery Box', 'Free Snack'],
    },
    chores: {
      players: ['Lin', 'Chris', 'Jules', 'Devon'],
      outcomes: ['Dishes', 'Trash & Recycling', 'Vacuum', 'Day Off!'],
    },
    teams: {
      players: ['Aria', 'Ben', 'Chloe', 'Dan', 'Eli', 'Fay'],
      outcomes: ['Presenter #1', 'Presenter #2', 'Presenter #3', 'Presenter #4', 'Presenter #5', 'Presenter #6'],
    },
  },
  'zh-CN': {
    coffee: {
      players: ['小明', '小红', '阿杰', '林林', '可乐'],
      outcomes: ['安全', '安全', '请客买奶茶!', '安全', '买点心'],
    },
    prizes: {
      players: ['1号选手', '2号选手', '3号选手', '4号选手', '5号选手', '6号选手'],
      outcomes: ['特等奖', '谢谢参与', '红包 50 元', '谢谢参与', '神秘盲盒', '零食大礼包'],
    },
    chores: {
      players: ['小陈', '小王', '小李', '小周'],
      outcomes: ['洗碗', '倒垃圾', '拖地', '今日轮空!'],
    },
    teams: {
      players: ['一鸣', '思琪', '子轩', '佳欣', '浩然', '雨桐'],
      outcomes: ['第 1 位分享', '第 2 位分享', '第 3 位分享', '第 4 位分享', '第 5 位分享', '第 6 位分享'],
    },
  },
  ja: {
    coffee: {
      players: ['ゆうた', 'あおい', 'けんじ', 'みさき', 'れん'],
      outcomes: ['セーフ', 'セーフ', 'コーヒー奢り!', 'セーフ', 'お菓子担当'],
    },
    prizes: {
      players: ['1番', '2番', '3番', '4番', '5番', '6番'],
      outcomes: ['特賞', 'ハズレ', 'ギフト券', 'ハズレ', 'シークレット', 'お菓子セット'],
    },
    chores: {
      players: ['佐藤', '鈴木', '高橋', '田中'],
      outcomes: ['食器洗い', 'ゴミ出し', '掃除機', '今日はお休み!'],
    },
    teams: {
      players: ['Aさん', 'Bさん', 'Cさん', 'Dさん', 'Eさん', 'Fさん'],
      outcomes: ['発表 1番', '発表 2番', '発表 3番', '発表 4番', '発表 5番', '発表 6番'],
    },
  },
}

interface CopyBundle {
  presetNames: Record<PresetKey, string>
  stageTitle: string
  setupBtn: string
  traceAllBtn: string
  newLadderBtn: string
  shuffleOutcomesBtn: string
  resetTraceBtn: string
  hideMiddleLabel: string
  hideOutcomesLabel: string
  manualEditLabel: string
  soundLabel: string
  densityLabel: string
  densityNames: Record<DensityLevel, string>
  speedLabel: string
  clickHint: string
  editHint: string
  curtainText: string
  statLanes: string
  statRungs: string
  statRevealed: string
  editorTitle: string
  addLaneBtn: string
  playerHeader: string
  outcomeHeader: string
  resultsTitle: string
  colPlayer: string
  colOutcome: string
  colCrossings: string
  copyMd: string
  exportCsv: string
  traceBtn: string
}

const COPY: Record<LocaleId, CopyBundle> = {
  en: {
    presetNames: {
      coffee: 'Coffee Run',
      prizes: 'Party Prizes',
      chores: 'Chore Rotation',
      teams: 'Presentation Order',
    },
    stageTitle: 'Interactive Ghost Leg Ladder',
    setupBtn: 'Lanes & Setup',
    traceAllBtn: 'Trace All',
    newLadderBtn: 'New Rungs',
    shuffleOutcomesBtn: 'Shuffle Bottom',
    resetTraceBtn: 'Clear Traces',
    hideMiddleLabel: 'Curtain (Hide Rungs)',
    hideOutcomesLabel: 'Hide Outcomes',
    manualEditLabel: 'Click Ladder to Add/Remove Rungs',
    soundLabel: 'Sound',
    densityLabel: 'Rung Density',
    densityNames: { low: 'Light', medium: 'Balanced', high: 'Dense' },
    speedLabel: 'Trace Speed',
    clickHint: 'Click any participant pill at the top to trace their path down the ladder.',
    editHint: 'Manual edit mode: click between two vertical lines to add a rung, or click a rung to remove it.',
    curtainText: 'RUNGS HIDDEN — TRACE TO REVEAL',
    statLanes: 'Lanes',
    statRungs: 'Rungs',
    statRevealed: 'Revealed',
    editorTitle: 'Participants & Bottom Outcomes (2–12 Lanes)',
    addLaneBtn: 'Add Lane',
    playerHeader: 'Top (Participant)',
    outcomeHeader: 'Bottom (Outcome / Prize)',
    resultsTitle: 'Match Results',
    colPlayer: 'Participant',
    colOutcome: 'Matched Outcome',
    colCrossings: 'Crossings',
    copyMd: 'Copy Markdown',
    exportCsv: 'Export CSV',
    traceBtn: 'Trace',
  },
  'zh-CN': {
    presetNames: {
      coffee: '谁请喝奶茶',
      prizes: '派对奖品池',
      chores: '家务值日分配',
      teams: '分享出场顺序',
    },
    stageTitle: '交互式画鬼脚 / 爬梯子画布',
    setupBtn: '名单与设置',
    traceAllBtn: '全部揭晓',
    newLadderBtn: '重绘横杠',
    shuffleOutcomesBtn: '打乱底部结果',
    resetTraceBtn: '重置轨迹',
    hideMiddleLabel: '遮幕模式（隐藏横杠）',
    hideOutcomesLabel: '隐藏底部结果',
    manualEditLabel: '点击画布手动增删横杠',
    soundLabel: '音效',
    densityLabel: '横杠密度',
    densityNames: { low: '稀疏', medium: '适中', high: '密集' },
    speedLabel: '追踪速度',
    clickHint: '点击顶部任意参与者卡片，即可沿梯子动画追踪最终落点。',
    editHint: '手动编辑模式已开启：点击两条竖线之间可新增横杠，点击已有横杠可删除。',
    curtainText: '横杠已遮蔽 — 揭晓路径时查看结果',
    statLanes: '通道',
    statRungs: '横杠',
    statRevealed: '已揭晓',
    editorTitle: '参与者与底部结果配置（2–12 条通道）',
    addLaneBtn: '新增通道',
    playerHeader: '顶部（参与者）',
    outcomeHeader: '底部（结果 / 奖项）',
    resultsTitle: '匹配结果清单',
    colPlayer: '参与者',
    colOutcome: '最终结果',
    colCrossings: '转折次数',
    copyMd: '复制 Markdown',
    exportCsv: '导出 CSV',
    traceBtn: '追踪',
  },
  ja: {
    presetNames: {
      coffee: 'コーヒー奢り決め',
      prizes: 'パーティー景品',
      chores: '当番・家事割り当て',
      teams: '発表順番決め',
    },
    stageTitle: 'インタラクティブあみだくじ盤面',
    setupBtn: '設定・編集',
    traceAllBtn: '全員まとめて発表',
    newLadderBtn: '横線を再生成',
    shuffleOutcomesBtn: '当たりをシャッフル',
    resetTraceBtn: '軌跡リセット',
    hideMiddleLabel: '目隠しモード（横線を隠す）',
    hideOutcomesLabel: '下の結果を隠す',
    manualEditLabel: '盤面クリックで横線を追加/削除',
    soundLabel: '効果音',
    densityLabel: '横線の密度',
    densityNames: { low: '少なめ', medium: '標準', high: '多め' },
    speedLabel: '再生速度',
    clickHint: '上部の参加者ボタンをクリックすると、あみだくじのルートをアニメーション追跡します。',
    editHint: '手動編集モード：縦線の間をクリックで横線追加、既存の横線をクリックで削除できます。',
    curtainText: '横線を隠しています — トレースで結果を確認',
    statLanes: 'レーン',
    statRungs: '横線',
    statRevealed: '発表済み',
    editorTitle: '参加者と下部結果の編集（2〜12 レーン）',
    addLaneBtn: 'レーン追加',
    playerHeader: '上部（参加者）',
    outcomeHeader: '下部（結果・景品）',
    resultsTitle: '抽選結果一覧',
    colPlayer: '参加者',
    colOutcome: '結果',
    colCrossings: '曲がった回数',
    copyMd: 'Markdown コピー',
    exportCsv: 'CSV 書き出し',
    traceBtn: '追跡',
  },
}

export function GhostLegLotteryTool() {
  const { locale } = useI18n()
  const copy = useLocalizedCopy(COPY)
  const localePresets = PRESETS_BY_LOCALE[locale]

  const [activePreset, setActivePreset] = useState<PresetKey | null>('coffee')
  const [setupOpen, setSetupOpen] = useState(false)
  const [players, setPlayers] = useState<string[]>(() => [...PRESETS_BY_LOCALE.en.coffee.players])
  const [outcomes, setOutcomes] = useState<string[]>(() => [...PRESETS_BY_LOCALE.en.coffee.outcomes])
  const [density, setDensity] = useState<DensityLevel>('medium')
  const [rungs, setRungs] = useState<Rung[]>(() => generateRungs(5, 'medium'))

  const [hideMiddle, setHideMiddle] = useState(false)
  const [hideOutcomes, setHideOutcomes] = useState(false)
  const [manualEdit, setManualEdit] = useState(false)
  const [soundEnabled, setSoundEnabled] = useState(true)
  const [speedMultiplier, setSpeedMultiplier] = useState<number>(1)

  const [revealedSet, setRevealedSet] = useState<Set<number>>(() => new Set())
  const [activeIndices, setActiveIndices] = useState<number[]>([])
  const [animProgress, setAnimProgress] = useState<number>(0)
  const [isAnimating, setIsAnimating] = useState(false)
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null)

  const rafRef = useRef<number | null>(null)
  const lastTickRef = useRef<number>(0)
  const svgRef = useRef<SVGSVGElement | null>(null)
  const didSyncLocaleRef = useRef(false)

  // Initialize locale-matched default preset on mount if non-English
  useEffect(() => {
    if (!didSyncLocaleRef.current) {
      didSyncLocaleRef.current = true
      if (locale !== 'en') {
        const def = PRESETS_BY_LOCALE[locale].coffee
        setPlayers([...def.players])
        setOutcomes([...def.outcomes])
        setRungs(generateRungs(def.players.length, 'medium'))
      }
    }
  }, [locale])

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
    }
  }, [])

  const count = players.length

  const allTraces = useMemo(() => {
    return Array.from({ length: count }, (_, idx) => traceLadder(idx, count, rungs))
  }, [count, rungs])

  const stopAnimation = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
    setIsAnimating(false)
  }, [])

  const clearTraces = useCallback(() => {
    stopAnimation()
    setRevealedSet(new Set())
    setActiveIndices([])
    setAnimProgress(0)
    setFocusedIndex(null)
  }, [stopAnimation])

  const startTrace = useCallback(
    (indices: number[]) => {
      if (indices.length === 0) return
      stopAnimation()
      setActiveIndices(indices)
      setFocusedIndex(indices.length === 1 ? indices[0] : null)
      setAnimProgress(0)
      setIsAnimating(true)

      const durationMs = Math.max(450, Math.round(1350 / speedMultiplier))
      const startTs = performance.now()
      lastTickRef.current = 0

      const step = (now: number) => {
        const p = Math.min(1, (now - startTs) / durationMs)
        setAnimProgress(p)

        if (soundEnabled && now - lastTickRef.current > 110 && p < 0.96) {
          lastTickRef.current = now
          playWheelTickSound(false, 0.35 + p * 0.55)
        }

        if (p < 1) {
          rafRef.current = requestAnimationFrame(step)
        } else {
          rafRef.current = null
          setIsAnimating(false)
          setRevealedSet((prev) => {
            const next = new Set(prev)
            for (const i of indices) next.add(i)
            return next
          })
          if (soundEnabled) {
            playWinFanfareSound(false)
          }
        }
      }

      rafRef.current = requestAnimationFrame(step)
    },
    [soundEnabled, speedMultiplier, stopAnimation],
  )

  const handleApplyPreset = (key: PresetKey) => {
    const p = localePresets[key]
    clearTraces()
    setActivePreset(key)
    setPlayers([...p.players])
    setOutcomes([...p.outcomes])
    setRungs(generateRungs(p.players.length, density))
  }

  const handleRegenerateRungs = (nextDensity = density, nextCount = count) => {
    clearTraces()
    setRungs(generateRungs(nextCount, nextDensity))
  }

  const handleShuffleOutcomes = () => {
    clearTraces()
    setOutcomes((prev) => shuffleArray(prev))
  }

  const handleAddLane = () => {
    if (count >= 12) return
    const nextCount = count + 1
    clearTraces()
    setActivePreset(null)
    setPlayers((prev) => [...prev, `#${nextCount}`])
    setOutcomes((prev) => [...prev, `Option ${nextCount}`])
    setRungs(generateRungs(nextCount, density))
  }

  const handleRemoveLane = (idx: number) => {
    if (count <= 2) return
    const nextCount = count - 1
    clearTraces()
    setActivePreset(null)
    setPlayers((prev) => prev.filter((_, i) => i !== idx))
    setOutcomes((prev) => prev.filter((_, i) => i !== idx))
    setRungs(generateRungs(nextCount, density))
  }

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!manualEdit || !svgRef.current) return
    const rect = svgRef.current.getBoundingClientRect()
    const svgX = ((e.clientX - rect.left) / rect.width) * SVG_W
    const svgY = ((e.clientY - rect.top) / rect.height) * SVG_H

    if (svgY < TOP_Y + 18 || svgY > BOT_Y - 18) return
    const yNorm = (svgY - TOP_Y) / (BOT_Y - TOP_Y)

    // Determine which gap between vertical lanes was clicked
    let clickedCol = -1
    for (let c = 0; c < count - 1; c++) {
      const x1 = laneX(c, count)
      const x2 = laneX(c + 1, count)
      if (svgX >= x1 + 6 && svgX <= x2 - 6) {
        clickedCol = c
        break
      }
    }
    if (clickedCol < 0) return

    // Check if clicking near an existing rung in this column -> remove it
    const existingIdx = rungs.findIndex(
      (r) => r.col === clickedCol && Math.abs(r.y - yNorm) < 0.032,
    )
    if (existingIdx >= 0) {
      clearTraces()
      setRungs((prev) => prev.filter((_, idx) => idx !== existingIdx))
      return
    }

    // Prevent touching rungs in adjacent columns at nearly the same Y
    const adjClash = rungs.some(
      (r) => Math.abs(r.col - clickedCol) === 1 && Math.abs(r.y - yNorm) < 0.024,
    )
    if (adjClash) return

    clearTraces()
    setRungs((prev) =>
      [...prev, { id: `m-${clickedCol}-${Date.now()}`, col: clickedCol, y: yNorm }].sort(
        (a, b) => a.y - b.y,
      ),
    )
  }

  const revealedRows = useMemo(() => {
    return Array.from(revealedSet)
      .sort((a, b) => a - b)
      .map((startIdx) => {
        const trace = allTraces[startIdx]
        return {
          startIdx,
          endIdx: trace.endIndex,
          player: players[startIdx] || `#${startIdx + 1}`,
          outcome: outcomes[trace.endIndex] || `#${trace.endIndex + 1}`,
          rungsCrossed: trace.rungsCrossed,
          color: LANE_COLORS[startIdx % LANE_COLORS.length],
        }
      })
  }, [allTraces, outcomes, players, revealedSet])

  const markdownTable = useMemo(() => {
    if (revealedRows.length === 0) return ''
    const header = `| ${copy.colPlayer} | ${copy.colOutcome} | ${copy.colCrossings} |\n| --- | --- | ---: |`
    const body = revealedRows
      .map((r) => `| ${r.player} | ${r.outcome} | ${r.rungsCrossed} |`)
      .join('\n')
    return `${header}\n${body}`
  }, [copy.colCrossings, copy.colOutcome, copy.colPlayer, revealedRows])

  const handleExportCsv = () => {
    if (revealedRows.length === 0) return
    const esc = (s: string) => `"${s.replaceAll('"', '""')}"`
    const lines = [
      [copy.colPlayer, copy.colOutcome, copy.colCrossings].map(esc).join(','),
      ...revealedRows.map((r) => [r.player, r.outcome, String(r.rungsCrossed)].map(esc).join(',')),
    ]
    exportTextFile('ghost-leg-results.csv', lines.join('\n'), 'text/csv;charset=utf-8')
  }

  const activeSet = useMemo(() => new Set(activeIndices), [activeIndices])

  return (
    <div className="flex flex-1 flex-col gap-3">
      <ToolPanel className="lg:flex lg:min-h-[calc(100svh-12.5rem)] lg:flex-col">
        {/* Single-Row Studio Control Bar */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] pb-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex flex-wrap items-center rounded-[var(--pt-radius-pill)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-0.5">
              {(['coffee', 'prizes', 'chores', 'teams'] as PresetKey[]).map((key) => {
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

            <div className="flex items-center gap-2 pt-mono text-xs tabular-nums text-[var(--pt-ink-muted)]">
              <span>
                {count} {copy.statLanes}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {rungs.length} {copy.statRungs}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {copy.statRevealed} {revealedSet.size}/{count}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <ToolButton
              variant="ghost"
              size="sm"
              onClick={() => setSoundEnabled((v) => !v)}
              aria-label={copy.soundLabel}
              title={copy.soundLabel}
            >
              {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            </ToolButton>

            <ToolButton
              variant={setupOpen ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => setSetupOpen((v) => !v)}
              aria-expanded={setupOpen}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>{copy.setupBtn}</span>
            </ToolButton>

            {(revealedSet.size > 0 || isAnimating) && (
              <ToolButton variant="ghost" size="sm" onClick={clearTraces} title={copy.resetTraceBtn}>
                <RotateCcw className="h-3.5 w-3.5" />
              </ToolButton>
            )}
          </div>
        </div>

        {/* Collapsible Setup & Lanes Drawer */}
        {setupOpen && (
          <div className="mb-3 space-y-3 rounded-lg border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5 border-b border-[var(--pt-border-subtle)] pb-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="pt-label">{copy.densityLabel}</span>
                <div className="inline-flex items-center rounded-[var(--pt-radius-pill)] border border-[var(--pt-border)] bg-[var(--pt-surface)] p-0.5">
                  {(['low', 'medium', 'high'] as DensityLevel[]).map((level) => (
                    <button
                      key={level}
                      type="button"
                      aria-pressed={density === level}
                      onClick={() => {
                        setDensity(level)
                        handleRegenerateRungs(level, count)
                      }}
                      className={cn(
                        'cursor-pointer rounded-[var(--pt-radius-pill)] px-2.5 py-0.5 text-xs font-semibold transition-colors',
                        density === level
                          ? 'bg-[var(--pt-ink)] text-[var(--pt-surface-elevated)]'
                          : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                      )}
                    >
                      {copy.densityNames[level]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="pt-label">{copy.speedLabel}</span>
                <div className="inline-flex items-center rounded-[var(--pt-radius-pill)] border border-[var(--pt-border)] bg-[var(--pt-surface)] p-0.5">
                  {[0.6, 1, 1.8, 3].map((spd) => (
                    <button
                      key={spd}
                      type="button"
                      aria-pressed={speedMultiplier === spd}
                      onClick={() => setSpeedMultiplier(spd)}
                      className={cn(
                        'cursor-pointer rounded-[var(--pt-radius-pill)] px-2 py-0.5 pt-mono text-xs font-semibold transition-colors',
                        speedMultiplier === spd
                          ? 'bg-[var(--pt-ink)] text-[var(--pt-surface-elevated)]'
                          : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                      )}
                    >
                      {spd === 1 ? '1.0×' : `${spd}×`}
                    </button>
                  ))}
                </div>
              </div>

              <ToolToggle checked={hideMiddle} onChange={setHideMiddle} label={copy.hideMiddleLabel} />
              <ToolToggle checked={hideOutcomes} onChange={setHideOutcomes} label={copy.hideOutcomesLabel} />
              <ToolToggle checked={manualEdit} onChange={setManualEdit} label={copy.manualEditLabel} />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="pt-label">{copy.editorTitle}</span>
                <ToolButton
                  variant="secondary"
                  size="sm"
                  onClick={handleAddLane}
                  disabled={count >= 12}
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{copy.addLaneBtn}</span>
                </ToolButton>
              </div>
              <div className="grid max-h-56 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-2">
                {players.map((p, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-[20px_1fr_1fr_auto] items-center gap-1.5"
                  >
                    <span
                      className="inline-flex h-5 w-5 items-center justify-center rounded-full pt-mono text-[0.75rem] font-bold text-white"
                      style={{ backgroundColor: LANE_COLORS[idx % LANE_COLORS.length] }}
                    >
                      {idx + 1}
                    </span>
                    <ToolInput
                      size="sm"
                      value={p}
                      onChange={(e) => {
                        const val = e.target.value
                        setActivePreset(null)
                        setPlayers((prev) => prev.map((item, i) => (i === idx ? val : item)))
                      }}
                      aria-label={`${copy.playerHeader} ${idx + 1}`}
                    />
                    <ToolInput
                      size="sm"
                      value={outcomes[idx] ?? ''}
                      onChange={(e) => {
                        const val = e.target.value
                        setActivePreset(null)
                        setOutcomes((prev) => prev.map((item, i) => (i === idx ? val : item)))
                      }}
                      aria-label={`${copy.outcomeHeader} ${idx + 1}`}
                    />
                    <div className="flex items-center gap-0.5">
                      <ToolButton
                        variant="ghost"
                        size="sm"
                        onClick={() => startTrace([idx])}
                        title={copy.traceBtn}
                        className="px-1.5"
                      >
                        <Play className="h-3.5 w-3.5" />
                      </ToolButton>
                      <ToolButton
                        variant="ghost"
                        size="sm"
                        onClick={() => handleRemoveLane(idx)}
                        disabled={count <= 2}
                        aria-label="Remove lane"
                        className="px-1.5"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </ToolButton>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Centered Interactive Ladder Stage */}
        <div className="flex flex-col items-center gap-3 py-1 lg:my-auto">
          <div className="w-full overflow-x-auto rounded border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-2">
            <svg
              ref={svgRef}
              viewBox={`0 0 ${SVG_W} ${SVG_H}`}
              onClick={handleSvgClick}
              style={{ maxWidth: 'min(100%, calc((100svh - 22rem) * 1.9545))' }}
              className={cn(
                'mx-auto block h-auto w-full min-w-[500px] select-none lg:min-w-0',
                manualEdit && 'cursor-crosshair',
              )}
            role="img"
            aria-label={copy.stageTitle}
          >
            {/* Vertical rails */}
            {players.map((_, idx) => {
              const x = laneX(idx, count)
              return (
                <line
                  key={`rail-${idx}`}
                  x1={x}
                  y1={TOP_Y}
                  x2={x}
                  y2={BOT_Y}
                  stroke="var(--pt-border-strong, var(--pt-border))"
                  strokeWidth={3}
                  strokeLinecap="round"
                  opacity={0.75}
                />
              )
            })}

            {/* Horizontal rungs */}
            {!hideMiddle &&
              rungs.map((r) => {
                const x1 = laneX(r.col, count)
                const x2 = laneX(r.col + 1, count)
                const y = normToY(r.y)
                return (
                  <g key={r.id}>
                    <line
                      x1={x1}
                      y1={y}
                      x2={x2}
                      y2={y}
                      stroke="var(--pt-ink-muted)"
                      strokeWidth={3}
                      strokeLinecap="round"
                    />
                    {manualEdit && (
                      <circle
                        cx={(x1 + x2) / 2}
                        cy={y}
                        r={4.5}
                        fill="var(--pt-surface-elevated)"
                        stroke="var(--pt-ink-muted)"
                        strokeWidth={1.5}
                      />
                    )}
                  </g>
                )
              })}

            {/* Curtain overlay if hideMiddle is active */}
            {hideMiddle && (
              <g>
                <rect
                  x={PAD_X - 24}
                  y={TOP_Y + 26}
                  width={SVG_W - (PAD_X - 24) * 2}
                  height={BOT_Y - TOP_Y - 52}
                  rx={10}
                  fill="var(--pt-surface-elevated)"
                  stroke="var(--pt-border)"
                  strokeWidth={2}
                  strokeDasharray="6 6"
                />
                <text
                  x={SVG_W / 2}
                  y={(TOP_Y + BOT_Y) / 2}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fill="var(--pt-ink-muted)"
                  fontSize={13}
                  fontWeight={700}
                  letterSpacing={1.5}
                >
                  {copy.curtainText}
                </text>
              </g>
            )}

            {/* Revealed static paths (only visible if not hidden by curtain) */}
            {!hideMiddle &&
              allTraces.map((trace) => {
                if (!revealedSet.has(trace.startIndex) || activeSet.has(trace.startIndex)) {
                  return null
                }
                const color = LANE_COLORS[trace.startIndex % LANE_COLORS.length]
                const dimmed = focusedIndex !== null && focusedIndex !== trace.startIndex
                const pts = trace.points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')
                return (
                  <polyline
                    key={`rev-${trace.startIndex}`}
                    points={pts}
                    fill="none"
                    stroke={color}
                    strokeWidth={dimmed ? 2.5 : 4.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    opacity={dimmed ? 0.25 : 0.92}
                  />
                )
              })}

            {/* Active animated traces */}
            {activeIndices.map((idx) => {
              const trace = allTraces[idx]
              if (!trace) return null
              const color = LANE_COLORS[idx % LANE_COLORS.length]
              const state = getPointAlongPath(trace, isAnimating ? animProgress : 1)
              return (
                <g key={`act-${idx}`}>
                  {!hideMiddle && (
                    <polyline
                      points={state.polyline}
                      fill="none"
                      stroke={color}
                      strokeWidth={5}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  )}
                  <circle
                    cx={state.x}
                    cy={state.y}
                    r={8}
                    fill={color}
                    stroke="#ffffff"
                    strokeWidth={2.5}
                  />
                </g>
              )
            })}

            {/* Top participant pills */}
            {players.map((name, idx) => {
              const x = laneX(idx, count)
              const color = LANE_COLORS[idx % LANE_COLORS.length]
              const isRevealed = revealedSet.has(idx)
              const isFocused = focusedIndex === idx
              const boxW = Math.min(110, Math.max(58, (SVG_W - PAD_X * 2) / Math.max(1, count - 1) - 10))
              const display = name.length > 10 ? `${name.slice(0, 9)}…` : name
              return (
                <g
                  key={`top-${idx}`}
                  onClick={(ev) => {
                    ev.stopPropagation()
                    startTrace([idx])
                  }}
                  style={{ cursor: 'pointer' }}
                >
                  <rect
                    x={x - boxW / 2}
                    y={12}
                    width={boxW}
                    height={36}
                    rx={8}
                    fill={isFocused || isRevealed ? color : 'var(--pt-surface-elevated)'}
                    stroke={color}
                    strokeWidth={isFocused ? 2.8 : 2}
                  />
                  <text
                    x={x}
                    y={31}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fill={isFocused || isRevealed ? '#ffffff' : 'var(--pt-ink)'}
                    fontSize={count > 9 ? 11 : 12.5}
                    fontWeight={700}
                  >
                    {display}
                  </text>
                </g>
              )
            })}

            {/* Bottom outcome pills */}
            {outcomes.map((label, endIdx) => {
              const x = laneX(endIdx, count)
              const matchedStart = allTraces.find(
                (t) => t.endIndex === endIdx && revealedSet.has(t.startIndex),
              )?.startIndex
              const color =
                matchedStart !== undefined
                  ? LANE_COLORS[matchedStart % LANE_COLORS.length]
                  : 'var(--pt-border)'
              const boxW = Math.min(116, Math.max(60, (SVG_W - PAD_X * 2) / Math.max(1, count - 1) - 8))
              const isMasked = hideOutcomes && matchedStart === undefined
              const rawText = isMasked ? '???' : label
              const display = rawText.length > 11 ? `${rawText.slice(0, 10)}…` : rawText
              return (
                <g key={`bot-${endIdx}`}>
                  <rect
                    x={x - boxW / 2}
                    y={BOT_Y + 10}
                    width={boxW}
                    height={38}
                    rx={8}
                    fill={
                      matchedStart !== undefined
                        ? color
                        : 'var(--pt-surface-elevated)'
                    }
                    stroke={color}
                    strokeWidth={matchedStart !== undefined ? 2.5 : 1.8}
                  />
                  <text
                    x={x}
                    y={BOT_Y + 29}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fill={matchedStart !== undefined ? '#ffffff' : 'var(--pt-ink)'}
                    fontSize={count > 9 ? 10.5 : 12}
                    fontWeight={700}
                  >
                    {display}
                  </text>
                </g>
              )
            })}
          </svg>
          </div>

          {/* Primary Actions Beneath Ladder */}
          <div className="flex flex-wrap items-center justify-center gap-2">
            <ToolButton
              variant="primary"
              onClick={() => startTrace(Array.from({ length: count }, (_, i) => i))}
            >
              <Play className="h-3.5 w-3.5" />
              <span>{copy.traceAllBtn}</span>
            </ToolButton>
            <ToolButton variant="secondary" onClick={() => handleRegenerateRungs()}>
              <Shuffle className="h-3.5 w-3.5" />
              <span>{copy.newLadderBtn}</span>
            </ToolButton>
            <ToolButton variant="secondary" onClick={handleShuffleOutcomes}>
              <Shuffle className="h-3.5 w-3.5" />
              <span>{copy.shuffleOutcomesBtn}</span>
            </ToolButton>
            <ToolButton
              variant="ghost"
              size="sm"
              onClick={clearTraces}
              disabled={revealedSet.size === 0 && !isAnimating}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{copy.resetTraceBtn}</span>
            </ToolButton>
          </div>
        </div>
      </ToolPanel>

      {/* Externalized Operation Hint */}
      <p className="px-1 text-center pt-mono text-xs text-[var(--pt-ink-muted)]">
        {manualEdit ? copy.editHint : copy.clickHint}
      </p>

      {/* Match Results Shelf (shown once at least one path is revealed) */}
      {revealedRows.length > 0 && (
        <ToolPanel
          title={copy.resultsTitle}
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
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--pt-border)]">
                  <th className="py-2 pr-2 pt-label">{copy.colPlayer}</th>
                  <th className="py-2 px-2 pt-label">{copy.colOutcome}</th>
                  <th className="py-2 pl-2 text-right pt-label">{copy.colCrossings}</th>
                </tr>
              </thead>
              <tbody>
                {revealedRows.map((row) => (
                  <tr
                    key={row.startIdx}
                    onClick={() => setFocusedIndex(row.startIdx)}
                    className="cursor-pointer border-b border-[var(--pt-border)]/50 transition-colors hover:bg-[var(--pt-surface-alt)]"
                  >
                    <td className="py-2 pr-2 font-semibold text-[var(--pt-ink)]">
                      <span
                        className="mr-2 inline-block h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: row.color }}
                      />
                      {row.player}
                    </td>
                    <td className="py-2 px-2">
                      <ToolBadge tone="neutral">{row.outcome}</ToolBadge>
                    </td>
                    <td className="py-2 pl-2 text-right pt-mono text-[var(--pt-ink-muted)]">
                      {row.rungsCrossed}
                    </td>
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
