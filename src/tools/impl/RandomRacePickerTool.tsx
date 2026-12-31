import {
  Download,
  Flag,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Trophy,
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
  cn,
} from '#/components/ui/Primitives'
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { observeDevicePixelRatio } from '#/lib/canvasRuntime'
import { exportTextFile, randomFloat } from '#/tools/random/randomEngine'
import {
  playWheelTickSound,
  playWinFanfareSound,
} from '#/tools/random/randomSound'
import { isTypingTarget } from '#/tools/time/timeFormat'

type ThemeKey = 'ducks' | 'marbles' | 'rockets' | 'runners'
type RaceMode = 'winner' | 'elimination'
type PresetKey = 'standup' | 'lunch' | 'prizes' | 'teams'

interface RacerState {
  id: number
  name: string
  color: string
  progress: number // 0..1
  speed: number
  burstTimer: number
  finishedAt: number | null
  rank: number | null
  wobblePhase: number
}

const LANE_COLORS = [
  '#f5326f',
  '#2563eb',
  '#059669',
  '#d97706',
  '#7c3aed',
  '#0891b2',
  '#e11d48',
  '#16a34a',
  '#ea580c',
  '#4f46e5',
  '#0d9488',
  '#c026d3',
  '#ca8a04',
  '#0284c7',
  '#dc2626',
  '#65a30d',
]

const THEME_GLYPHS: Record<ThemeKey, string> = {
  ducks: '🦆',
  marbles: '●',
  rockets: '🚀',
  runners: '🏃',
}

const PRESETS: Record<LocaleId, Record<PresetKey, string[]>> = {
  en: {
    standup: ['Alex', 'Maya', 'Kenji', 'Sofia', 'Liam', 'Chloe'],
    lunch: ['Ramen', 'Tacos', 'Sushi', 'Wood-Fired Pizza', 'Pho', 'Burgers'],
    prizes: ['Grand Prize', 'Coffee Voucher', 'Mechanical Keycap', 'Mystery Box', 'Early Friday', 'Team Swag'],
    teams: ['Alpha Squad', 'Nebula', 'Orbit', 'Pulse', 'Vertex', 'Apex', 'Nova', 'Zenith'],
  },
  'zh-CN': {
    standup: ['小明', '小红', '阿杰', '林琳', '思远', '嘉豪'],
    lunch: ['兰州拉面', '日式猪排饭', '重庆小面', '轻食沙拉', '潮汕牛肉粿', '麻辣香锅'],
    prizes: ['特等奖红包', '精品手冲券', '机械键盘帽', '神秘盲盒', '周五提前下班', '周边礼盒'],
    teams: ['星辰队', '极光队', '破晓队', '脉冲队', '领航队', '雷霆队', '蓝鲸队', '赤焰队'],
  },
  ja: {
    standup: ['佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺'],
    lunch: ['ラーメン', '寿司', 'カレー', 'パスタ', 'とんかつ', '定食'],
    prizes: ['特賞ギフト', 'コーヒー券', 'ガジェット賞', 'ミステリーBOX', '早帰り券', 'ノベルティ'],
    teams: ['アルファ', 'ネビュラ', 'オービット', 'パルス', 'バーテックス', 'ノヴァ', 'ゼニス', 'エイペックス'],
  },
}

const COPY: Record<
  LocaleId,
  {
    startBtn: string
    racingBtn: string
    resetBtn: string
    rosterBtn: string
    settingsBtn: string
    soundOn: string
    soundOff: string
    racersLabel: string
    racersHint: string
    themeLabel: string
    themes: Record<ThemeKey, string>
    durationLabel: string
    paceLabels: Record<4 | 8 | 14, string>
    modeLabel: string
    modeWinner: string
    modeElimination: string
    presetNames: Record<PresetKey, string>
    lanesCount: (n: number) => string
    podiumTitle: string
    eliminatedBanner: (name: string) => string
    winnerBanner: (name: string) => string
    removeEliminatedBtn: string
    exportMd: string
    exportCsv: string
    rankCol: string
    nameCol: string
    timeCol: string
    minTwoErr: string
    shortcutHint: string
  }
> = {
  en: {
    startBtn: 'Start Race',
    racingBtn: 'Racing…',
    resetBtn: 'Reset',
    rosterBtn: 'Edit Racers',
    settingsBtn: 'Track Rules',
    soundOn: 'Sound On',
    soundOff: 'Muted',
    racersLabel: 'Participants (1 per line, 2–16 lanes)',
    racersHint: 'Fair Web Crypto speed bursts & rubber-band drama keep finishes exciting.',
    themeLabel: 'Racer Style',
    themes: {
      ducks: 'Ducks',
      marbles: 'Marbles',
      rockets: 'Rockets',
      runners: 'Sprinters',
    },
    durationLabel: 'Race Pace',
    paceLabels: {
      4: '4s Sprint',
      8: '8s Standard',
      14: '14s Suspense',
    },
    modeLabel: 'Finish Rule',
    modeWinner: 'First Wins',
    modeElimination: 'Last Out',
    presetNames: {
      standup: 'Standup',
      lunch: 'Lunch',
      prizes: 'Raffle',
      teams: '8-Team',
    },
    lanesCount: (n) => `${n} lanes`,
    podiumTitle: 'Podium & Finish Times',
    eliminatedBanner: (name) => `Last across the line (Eliminated): ${name}`,
    winnerBanner: (name) => `Winner: ${name}!`,
    removeEliminatedBtn: 'Remove Last & Race Again',
    exportMd: 'Copy Markdown',
    exportCsv: 'Export CSV',
    rankCol: 'Rank',
    nameCol: 'Participant',
    timeCol: 'Finish Time',
    minTwoErr: 'Enter at least 2 participants to race.',
    shortcutHint: 'Space = Start Race · R = Reset Track',
  },
  'zh-CN': {
    startBtn: '发令开跑',
    racingBtn: '竞速中…',
    resetBtn: '重置',
    rosterBtn: '编辑选手',
    settingsBtn: '赛道规则',
    soundOn: '音效开',
    soundOff: '已静音',
    racersLabel: '参赛名单（每行 1 位，支持 2–16 条赛道）',
    racersHint: '基于 Web Crypto 真随机加速爆发与尾流波动，不到冲线前充满悬念。',
    themeLabel: '赛道角色',
    themes: {
      ducks: '小黄鸭',
      marbles: '玻璃弹珠',
      rockets: '推进火箭',
      runners: '短跑健将',
    },
    durationLabel: '比赛时长',
    paceLabels: {
      4: '4秒 冲刺',
      8: '8秒 标准',
      14: '14秒 悬念',
    },
    modeLabel: '胜负模式',
    modeWinner: '冠军冲线',
    modeElimination: '末位淘汰',
    presetNames: {
      standup: '站会顺序',
      lunch: '午饭决策',
      prizes: '年会抽奖',
      teams: '8队小组',
    },
    lanesCount: (n) => `${n} 条赛道`,
    podiumTitle: '领奖台与冲线用时',
    eliminatedBanner: (name) => `本轮末位淘汰：${name}`,
    winnerBanner: (name) => `本轮冠军：${name}！`,
    removeEliminatedBtn: '移出末位并开启下一轮',
    exportMd: '复制 Markdown',
    exportCsv: '导出 CSV',
    rankCol: '名次',
    nameCol: '参赛者',
    timeCol: '冲线耗时',
    minTwoErr: '请至少输入 2 位参赛者。',
    shortcutHint: 'Space = 发令开跑 · R = 重置赛道',
  },
  ja: {
    startBtn: 'レース開始',
    racingBtn: 'レース中…',
    resetBtn: 'リセット',
    rosterBtn: '参加者編集',
    settingsBtn: 'ルール設定',
    soundOn: '効果音 ON',
    soundOff: 'ミュート',
    racersLabel: '参加者（1行に1名・2〜16レーン）',
    racersHint: 'Web Crypto 暗号乱数による加速ブーストで最後まで結果が読めない白熱レース。',
    themeLabel: 'スタイル',
    themes: {
      ducks: 'アヒル',
      marbles: 'ビー玉',
      rockets: 'ロケット',
      runners: 'スプリンター',
    },
    durationLabel: 'レース時間',
    paceLabels: {
      4: '4秒 短距離',
      8: '8秒 標準',
      14: '14秒 白熱',
    },
    modeLabel: '勝敗ルール',
    modeWinner: '1着優勝',
    modeElimination: '最下位脱落',
    presetNames: {
      standup: '朝会順',
      lunch: 'ランチ',
      prizes: '景品抽選',
      teams: '8チーム',
    },
    lanesCount: (n) => `${n} レーン`,
    podiumTitle: '表彰台＆タイム一覧',
    eliminatedBanner: (name) => `最下位（脱落）：${name}`,
    winnerBanner: (name) => `優勝：${name}！`,
    removeEliminatedBtn: '最下位を外して次のラウンドへ',
    exportMd: 'Markdown コピー',
    exportCsv: 'CSV 書き出し',
    rankCol: '順位',
    nameCol: '参加者',
    timeCol: 'タイム',
    minTwoErr: '2名以上の参加者を入力してください。',
    shortcutHint: 'Space = レース開始 · R = リセット',
  },
}

export function RandomRacePickerTool() {
  const { locale } = useI18n()
  const copy = useLocalizedCopy(COPY)
  const [activePreset, setActivePreset] = useState<PresetKey | null>('lunch')
  const [rawList, setRawList] = useState(() => PRESETS.en.lunch.join('\n'))
  const [theme, setTheme] = useState<ThemeKey>('ducks')
  const [paceSec, setPaceSec] = useState<4 | 8 | 14>(8)
  const [mode, setMode] = useState<RaceMode>('winner')
  const [soundOn, setSoundOn] = useState(true)
  const [showRoster, setShowRoster] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const [racing, setRacing] = useState(false)
  const [elapsedMs, setElapsedMs] = useState(0)
  const [racers, setRacers] = useState<RacerState[]>([])
  const [leaderName, setLeaderName] = useState('—')

  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const racersRef = useRef<RacerState[]>([])
  const rafRef = useRef<number | null>(null)
  const racingRef = useRef(false)
  const soundOnRef = useRef(soundOn)
  const startTimeRef = useRef<number>(0)
  const lastFrameRef = useRef<number>(0)
  const lastTickRef = useRef<number>(0)
  const finishedCountRef = useRef<number>(0)

  useEffect(() => {
    soundOnRef.current = soundOn
  }, [soundOn])

  const parsedNames = useMemo(() => {
    return rawList
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 16)
  }, [rawList])

  const buildInitialRacers = useCallback((names: string[]): RacerState[] => {
    return names.map((name, idx) => ({
      id: idx,
      name,
      color: LANE_COLORS[idx % LANE_COLORS.length],
      progress: 0,
      speed: 0.08 + randomFloat() * 0.04,
      burstTimer: randomFloat() * 0.8,
      finishedAt: null,
      rank: null,
      wobblePhase: randomFloat() * Math.PI * 2,
    }))
  }, [])

  // Keep idle lane preview synced with roster changes
  useEffect(() => {
    if (racingRef.current) return
    const next = buildInitialRacers(parsedNames)
    racersRef.current = next
    setRacers(next)
    setElapsedMs(0)
    setLeaderName('—')
  }, [parsedNames, buildInitialRacers])

  const drawTrack = useCallback(
    (list: RacerState[], clockSec: number) => {
      const canvas = canvasRef.current
      if (!canvas) return
      const ctx = canvas.getContext('2d')
      if (!ctx) return

      const w = 880
      const laneCount = Math.max(2, list.length)
      const laneH = Math.max(30, Math.min(48, Math.floor(380 / laneCount)))
      const h = Math.max(180, laneCount * laneH + 28)
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5)
      const targetW = Math.round(w * dpr)
      const targetH = Math.round(h * dpr)
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW
        canvas.height = targetH
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      const cs = getComputedStyle(document.documentElement)
      const bgAlt = cs.getPropertyValue('--pt-surface-alt').trim() || '#18181b'
      const bgCard = cs.getPropertyValue('--pt-surface').trim() || '#121214'
      const ink = cs.getPropertyValue('--pt-ink').trim() || '#f4f4f5'
      const muted = cs.getPropertyValue('--pt-ink-muted').trim() || '#8f8f94'
      const border = cs.getPropertyValue('--pt-border').trim() || '#2d2d2e'

      ctx.clearRect(0, 0, w, h)
      ctx.fillStyle = bgCard
      ctx.fillRect(0, 0, w, h)

      const startX = 112
      const finishX = w - 42
      const trackLen = finishX - startX

      // Checkered finish line
      const checkSize = 8
      for (let y = 12; y < h - 12; y += checkSize) {
        for (let col = 0; col < 2; col++) {
          const isDark = (Math.floor(y / checkSize) + col) % 2 === 0
          ctx.fillStyle = isDark ? ink : bgAlt
          ctx.fillRect(finishX + col * checkSize, y, checkSize, checkSize)
        }
      }

      // Distance quarter markers
      ctx.strokeStyle = border
      ctx.setLineDash([4, 4])
      for (const q of [0.25, 0.5, 0.75]) {
        const x = startX + trackLen * q
        ctx.beginPath()
        ctx.moveTo(x, 12)
        ctx.lineTo(x, h - 12)
        ctx.stroke()
      }
      ctx.setLineDash([])

      // Lanes & racers
      list.forEach((r, idx) => {
        const yTop = 14 + idx * laneH
        const yMid = yTop + laneH / 2

        if (idx % 2 === 0) {
          ctx.fillStyle = bgAlt
          ctx.globalAlpha = 0.45
          ctx.fillRect(8, yTop, w - 16, laneH - 2)
          ctx.globalAlpha = 1
        }

        // Lane label
        ctx.fillStyle = ink
        ctx.font = '600 12px "JetBrains Mono", monospace'
        ctx.textAlign = 'right'
        ctx.textBaseline = 'middle'
        const clipped = r.name.length > 11 ? `${r.name.slice(0, 10)}…` : r.name
        ctx.fillText(clipped, startX - 14, yMid)

        // Progress trail
        const rx = startX + Math.min(1, r.progress) * trackLen
        ctx.fillStyle = r.color
        ctx.globalAlpha = 0.22
        ctx.fillRect(startX, yMid - 4, Math.max(0, rx - startX), 8)
        ctx.globalAlpha = 1

        // Token body
        const bob = r.finishedAt === null ? Math.sin(clockSec * 12 + r.wobblePhase) * 2.2 : 0
        ctx.beginPath()
        ctx.fillStyle = r.color
        ctx.arc(rx, yMid + bob, Math.min(14, laneH * 0.34), 0, Math.PI * 2)
        ctx.fill()

        if (theme === 'marbles') {
          ctx.beginPath()
          ctx.fillStyle = 'rgba(255,255,255,0.45)'
          ctx.arc(rx - 4, yMid + bob - 4, 4, 0, Math.PI * 2)
          ctx.fill()
        } else {
          ctx.font = `${Math.min(16, Math.floor(laneH * 0.48))}px sans-serif`
          ctx.textAlign = 'center'
          ctx.textBaseline = 'middle'
          ctx.fillText(THEME_GLYPHS[theme], rx, yMid + bob + 1)
        }

        // Rank badge on finish
        if (r.rank !== null) {
          ctx.fillStyle = r.rank === 1 ? '#f59e0b' : muted
          ctx.font = '700 11px "JetBrains Mono", monospace'
          ctx.textAlign = 'left'
          ctx.fillText(`#${r.rank}`, finishX + 20, yMid)
        }
      })
    },
    [theme],
  )

  const elapsedMsRef = useRef(elapsedMs)
  elapsedMsRef.current = elapsedMs

  useEffect(() => {
    drawTrack(racers, elapsedMs / 1000)
  }, [racers, elapsedMs, drawTrack])

  useEffect(() => {
    return observeDevicePixelRatio(() => {
      drawTrack(racersRef.current, elapsedMsRef.current / 1000)
    })
  }, [drawTrack])

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
    }
  }, [])

  const startRace = useCallback(() => {
    if (racingRef.current || parsedNames.length < 2) return
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)

    const fresh = buildInitialRacers(parsedNames)
    racersRef.current = fresh
    finishedCountRef.current = 0
    racingRef.current = true
    setRacers(fresh)
    setElapsedMs(0)
    setRacing(true)

    const now = performance.now()
    startTimeRef.current = now
    lastFrameRef.current = now
    lastTickRef.current = now

    const baseRate = 1 / Math.max(3, paceSec)

    const step = (ts: number) => {
      const dt = Math.min(0.05, Math.max(0.004, (ts - lastFrameRef.current) / 1000))
      lastFrameRef.current = ts
      const totalMs = ts - startTimeRef.current
      const list = racersRef.current

      let maxProg = -1
      let curLead = '—'

      for (const r of list) {
        if (r.finishedAt !== null) continue
        r.burstTimer -= dt
        if (r.burstTimer <= 0) {
          // Fair CSPRNG velocity shift (0.45x .. 1.75x of base pace)
          r.speed = baseRate * (0.45 + randomFloat() * 1.3)
          r.burstTimer = 0.25 + randomFloat() * 0.55
        }
        r.progress = Math.min(1, r.progress + r.speed * dt)
        if (r.progress >= 1 && r.finishedAt === null) {
          finishedCountRef.current += 1
          r.rank = finishedCountRef.current
          r.finishedAt = totalMs
          if (r.rank === 1 && soundOnRef.current) {
            playWinFanfareSound()
          }
        }
        if (r.progress > maxProg) {
          maxProg = r.progress
          curLead = r.name
        }
      }

      if (soundOnRef.current && ts - lastTickRef.current > 210 && finishedCountRef.current === 0) {
        lastTickRef.current = ts
        playWheelTickSound()
      }

      drawTrack(list, totalMs / 1000)
      setElapsedMs(totalMs)
      if (finishedCountRef.current === 0) setLeaderName(curLead)

      if (finishedCountRef.current < list.length) {
        rafRef.current = requestAnimationFrame(step)
      } else {
        racingRef.current = false
        setRacers([...list])
        setRacing(false)
        rafRef.current = null
      }
    }

    rafRef.current = requestAnimationFrame(step)
  }, [buildInitialRacers, drawTrack, paceSec, parsedNames])

  const resetTrack = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
    racingRef.current = false
    setRacing(false)
    const next = buildInitialRacers(parsedNames)
    racersRef.current = next
    setRacers(next)
    setElapsedMs(0)
    setLeaderName('—')
  }, [buildInitialRacers, parsedNames])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isTypingTarget(event.target) || event.metaKey || event.ctrlKey || event.altKey) {
        return
      }
      if (event.code === 'Space') {
        event.preventDefault()
        startRace()
      } else if (event.key.toLowerCase() === 'r') {
        event.preventDefault()
        resetTrack()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [resetTrack, startRace])

  const rankings = useMemo(() => {
    return racers
      .filter((r) => r.rank !== null)
      .sort((a, b) => (a.rank ?? 999) - (b.rank ?? 999))
  }, [racers])

  const winner = rankings[0] ?? null
  const lastPlace = rankings.length === racers.length && rankings.length >= 2 ? rankings[rankings.length - 1] : null

  const markdownTable = useMemo(() => {
    if (rankings.length === 0) return ''
    const lines = [
      `| ${copy.rankCol} | ${copy.nameCol} | ${copy.timeCol} |`,
      '| :---: | :--- | ---: |',
      ...rankings.map(
        (r) => `| #${r.rank} | ${r.name} | ${((r.finishedAt ?? 0) / 1000).toFixed(2)}s |`,
      ),
    ]
    return lines.join('\n')
  }, [rankings, copy.rankCol, copy.nameCol, copy.timeCol])

  const exportCsv = () => {
    if (rankings.length === 0) return
    const rows = [
      'Rank,Participant,FinishSeconds',
      ...rankings.map(
        (r) => `${r.rank},"${r.name.replaceAll('"', '""')}",${((r.finishedAt ?? 0) / 1000).toFixed(3)}`,
      ),
    ]
    exportTextFile('race-results.csv', rows.join('\n'), 'text/csv;charset=utf-8')
  }

  const handleRemoveLastPlace = () => {
    if (!lastPlace) return
    const nextNames = parsedNames.filter((n, idx) => !(n === lastPlace.name && idx === lastPlace.id))
    setActivePreset(null)
    setRawList(nextNames.join('\n'))
  }

  return (
    <div className="flex flex-1 flex-col gap-3">
      {/* Primary Interactive Race Stage */}
      <ToolPanel className="lg:flex lg:min-h-[calc(100svh-12.5rem)] lg:flex-col">
        {/* Single-Row Studio Control Bar */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] pb-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="inline-flex items-center rounded-[var(--pt-radius-pill)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-0.5">
              {(['standup', 'lunch', 'prizes', 'teams'] as PresetKey[]).map((key) => {
                const active = activePreset === key
                return (
                  <button
                    key={key}
                    type="button"
                    disabled={racing}
                    aria-pressed={active}
                    onClick={() => {
                      if (racing) return
                      setActivePreset(key)
                      setRawList(PRESETS[locale][key].join('\n'))
                    }}
                    className={cn(
                      'cursor-pointer rounded-[var(--pt-radius-pill)] px-2.5 py-1 text-xs font-semibold transition-colors disabled:opacity-50',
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
              <span className="pt-mono tabular-nums">{copy.lanesCount(parsedNames.length)}</span>
            </ToolBadge>
            <ToolBadge tone={racing ? 'accent' : 'neutral'}>
              <span className="pt-mono tabular-nums">{(elapsedMs / 1000).toFixed(2)}s</span>
            </ToolBadge>
            {(racing || winner) && leaderName !== '—' && (
              <ToolBadge tone="accent2">{winner ? winner.name : leaderName}</ToolBadge>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <ToolButton
              variant={showRoster ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => {
                setShowRoster((v) => !v)
                setShowSettings(false)
              }}
            >
              <Users className="h-3.5 w-3.5" />
              <span>{copy.rosterBtn}</span>
            </ToolButton>
            <ToolButton
              variant={showSettings ? 'primary' : 'ghost'}
              size="sm"
              onClick={() => {
                setShowSettings((v) => !v)
                setShowRoster(false)
              }}
              aria-label={copy.settingsBtn}
              title={copy.settingsBtn}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
            </ToolButton>
            <ToolButton
              variant="ghost"
              size="sm"
              onClick={() => setSoundOn((v) => !v)}
              aria-label={soundOn ? copy.soundOn : copy.soundOff}
              title={soundOn ? copy.soundOn : copy.soundOff}
            >
              {soundOn ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            </ToolButton>
            <ToolButton
              variant="ghost"
              size="sm"
              onClick={resetTrack}
              aria-label={copy.resetBtn}
              title={copy.resetBtn}
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </ToolButton>
          </div>
        </div>

        {/* Collapsible Track Rules & Theme Tray */}
        {showSettings && (
          <div className="mb-3 flex flex-wrap items-center gap-3 rounded-[var(--pt-radius-card)] border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="pt-label text-[var(--pt-ink-muted)]">{copy.themeLabel}</span>
              <div className="inline-flex items-center rounded-[var(--pt-radius-pill)] border border-[var(--pt-border)] bg-[var(--pt-surface)] p-0.5">
                {(['ducks', 'marbles', 'rockets', 'runners'] as ThemeKey[]).map((tk) => (
                  <button
                    key={tk}
                    type="button"
                    disabled={racing}
                    aria-pressed={theme === tk}
                    onClick={() => setTheme(tk)}
                    className={cn(
                      'cursor-pointer rounded-[var(--pt-radius-pill)] px-2.5 py-1 text-xs font-semibold transition-colors disabled:opacity-50',
                      theme === tk
                        ? 'bg-[var(--pt-ink)] text-[var(--pt-surface-elevated)]'
                        : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                    )}
                  >
                    {THEME_GLYPHS[tk]} {copy.themes[tk]}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="pt-label text-[var(--pt-ink-muted)]">{copy.durationLabel}</span>
              <div className="inline-flex items-center rounded-[var(--pt-radius-pill)] border border-[var(--pt-border)] bg-[var(--pt-surface)] p-0.5">
                {([4, 8, 14] as const).map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    disabled={racing}
                    aria-pressed={paceSec === sec}
                    onClick={() => setPaceSec(sec)}
                    className={cn(
                      'cursor-pointer rounded-[var(--pt-radius-pill)] px-2.5 py-1 text-xs font-semibold transition-colors disabled:opacity-50',
                      paceSec === sec
                        ? 'bg-[var(--pt-ink)] text-[var(--pt-surface-elevated)]'
                        : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                    )}
                  >
                    {copy.paceLabels[sec]}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="pt-label text-[var(--pt-ink-muted)]">{copy.modeLabel}</span>
              <div className="inline-flex items-center rounded-[var(--pt-radius-pill)] border border-[var(--pt-border)] bg-[var(--pt-surface)] p-0.5">
                {(
                  [
                    ['winner', copy.modeWinner],
                    ['elimination', copy.modeElimination],
                  ] as const
                ).map(([m, label]) => (
                  <button
                    key={m}
                    type="button"
                    disabled={racing}
                    aria-pressed={mode === m}
                    onClick={() => setMode(m)}
                    className={cn(
                      'cursor-pointer rounded-[var(--pt-radius-pill)] px-2.5 py-1 text-xs font-semibold transition-colors disabled:opacity-50',
                      mode === m
                        ? 'bg-[var(--pt-ink)] text-[var(--pt-surface-elevated)]'
                        : 'text-[var(--pt-ink-muted)] hover:text-[var(--pt-ink)]',
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Collapsible Roster Drawer */}
        {showRoster && (
          <div className="mb-3 rounded-[var(--pt-radius-card)] border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-3">
            <ToolField label={copy.racersLabel} hint={copy.racersHint}>
              <ToolTextarea
                rows={6}
                value={rawList}
                disabled={racing}
                onChange={(e) => {
                  setActivePreset(null)
                  setRawList(e.target.value)
                }}
                className="pt-mono text-xs"
              />
            </ToolField>
          </div>
        )}

        {/* Centerpiece: Live Photo-Finish Track + Result Band + Primary Controls */}
        <div className="flex flex-col items-center gap-3 py-1 lg:my-auto">
          <div className="w-full max-w-[min(920px,calc((100svh-24rem)*2.35))] overflow-x-auto rounded-[var(--pt-radius-card)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-2">
            <canvas
              ref={canvasRef}
              width={880}
              height={260}
              className="block w-full min-w-[520px]"
            />
          </div>

          {/* Reserved Result / Validation Band (zero CLS) */}
          <div className="flex min-h-[40px] flex-wrap items-center justify-center gap-2 text-center">
            {winner && !racing ? (
              <div className="flex flex-wrap items-center justify-center gap-2 rounded-[var(--pt-radius-card)] border border-[var(--pt-accent)] bg-[var(--pt-surface-alt)] px-3.5 py-1.5">
                <Trophy className="h-4 w-4 text-[var(--pt-accent)]" />
                <span className="text-sm font-bold text-[var(--pt-ink)]">
                  {mode === 'elimination' && lastPlace
                    ? copy.eliminatedBanner(lastPlace.name)
                    : copy.winnerBanner(winner.name)}
                </span>
                {mode === 'elimination' && lastPlace && parsedNames.length > 2 && (
                  <ToolButton size="sm" variant="secondary" onClick={handleRemoveLastPlace}>
                    <Flag className="h-3.5 w-3.5" />
                    <span>{copy.removeEliminatedBtn}</span>
                  </ToolButton>
                )}
              </div>
            ) : parsedNames.length < 2 ? (
              <span className="text-xs font-medium text-[var(--pt-danger)]">{copy.minTwoErr}</span>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2">
            <ToolButton
              variant="primary"
              onClick={startRace}
              disabled={racing || parsedNames.length < 2}
              className="min-w-[156px]"
            >
              <Play className="h-3.5 w-3.5" />
              <span>{racing ? copy.racingBtn : copy.startBtn}</span>
            </ToolButton>
            <ToolButton variant="secondary" onClick={resetTrack}>
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{copy.resetBtn}</span>
            </ToolButton>
          </div>
        </div>
      </ToolPanel>

      {/* Externalized Keyboard Shortcut Hint */}
      <p className="px-1 text-center pt-mono text-xs text-[var(--pt-ink-muted)]">
        {copy.shortcutHint}
      </p>

      {/* Official Podium & Finish Times (rendered only once a race completes) */}
      {rankings.length > 0 && (
        <ToolPanel
          title={copy.podiumTitle}
          actions={
            <div className="flex gap-1.5">
              <CopyButton value={markdownTable} label={copy.exportMd} />
              <ToolButton variant="ghost" size="sm" onClick={exportCsv}>
                <Download className="h-3.5 w-3.5" />
                <span>{copy.exportCsv}</span>
              </ToolButton>
            </div>
          }
        >
          <div className="max-h-[340px] overflow-auto rounded-lg border border-[var(--pt-border)]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--pt-border)] bg-[var(--pt-surface-alt)] pt-mono text-xs uppercase text-[var(--pt-ink-muted)]">
                <tr>
                  <th className="px-3 py-2">{copy.rankCol}</th>
                  <th className="px-3 py-2">{copy.nameCol}</th>
                  <th className="px-3 py-2 text-right">{copy.timeCol}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--pt-border)]">
                {rankings.map((r) => (
                  <tr key={r.id} className="hover:bg-[var(--pt-surface-alt)]/50">
                    <td className="px-3 py-2 pt-mono font-bold">
                      <ToolBadge
                        tone={
                          r.rank === 1
                            ? 'accent'
                            : mode === 'elimination' && r.rank === rankings.length
                              ? 'danger'
                              : 'neutral'
                        }
                      >
                        #{r.rank}
                      </ToolBadge>
                    </td>
                    <td className="px-3 py-2 font-medium text-[var(--pt-ink)]">
                      <span
                        className="mr-2 inline-block h-2.5 w-2.5 rounded-full align-middle"
                        style={{ background: r.color }}
                      />
                      {r.name}
                    </td>
                    <td className="px-3 py-2 text-right pt-mono text-[var(--pt-ink-soft)]">
                      {((r.finishedAt ?? 0) / 1000).toFixed(2)}s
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
