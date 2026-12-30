import {
  ArrowUpDown,
  Download,
  Maximize2,
  Minimize2,
  Minus,
  Pencil,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
  Trophy,
  Undo2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  cn,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { trackToolOutput } from '#/lib/analytics'
import { playWheelTickSound, playWinFanfareSound } from '#/tools/random/randomSound'
import {
  exportCsvFile,
  isTypingTarget,
  safeLoadStorage,
  safeSaveStorage,
} from '#/tools/time/timeFormat'
import { useFullscreenStage, useWakeLock } from '#/tools/time/useFullscreenWakeLock'

interface TeamEntry {
  id: string
  name: string
  score: number
  color: string
}

type ScoreLogEntry =
  | {
      kind: 'delta'
      id: string
      teamId: string
      teamName: string
      delta: number
      nextScore: number
      time: string
    }
  | {
      kind: 'reset'
      id: string
      previousScores: Record<string, number>
      time: string
    }

interface PersistedScoreboard {
  teams: TeamEntry[]
  targetScore: number
  logs: ScoreLogEntry[]
  totalEvents: number
  sortByRank: boolean
  soundEnabled: boolean
}

const STORAGE_KEY = 'panetool:scoreboard:v1'
const MAX_LOGS = 100
const MAX_TARGET_SCORE = 999_999
const MAX_TEAM_NAME_LENGTH = 40

const TEAM_COLORS = [
  '#E0245E',
  '#2563EB',
  '#059669',
  '#D97706',
  '#7C3AED',
  '#0891B2',
  '#DC2626',
  '#4F46E5',
] as const

let uniqueSeq = 0
function createUniqueId(prefix: 'team' | 'log'): string {
  uniqueSeq += 1
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`
  }
  return `${prefix}-${Date.now()}-${uniqueSeq}-${Math.random().toString(36).slice(2, 6)}`
}

function pickNextTeamColor(existingTeams: readonly TeamEntry[]): string {
  const used = new Set(existingTeams.map((t) => t.color))
  for (const color of TEAM_COLORS) {
    if (!used.has(color)) return color
  }
  return TEAM_COLORS[existingTeams.length % TEAM_COLORS.length]
}

function getNextCycledColor(current: string): string {
  const idx = TEAM_COLORS.indexOf(current as (typeof TEAM_COLORS)[number])
  return TEAM_COLORS[(idx + 1) % TEAM_COLORS.length]
}

function sanitizeStoredData(
  raw: unknown,
  defaultTeams: TeamEntry[],
): PersistedScoreboard {
  if (!raw || typeof raw !== 'object') {
    return {
      teams: defaultTeams,
      targetScore: 0,
      logs: [],
      totalEvents: 0,
      sortByRank: false,
      soundEnabled: true,
    }
  }
  const obj = raw as Record<string, unknown>

  const seenTeamIds = new Set<string>()
  const validTeams: TeamEntry[] = []
  if (Array.isArray(obj.teams)) {
    for (let i = 0; i < obj.teams.length; i++) {
      const item = obj.teams[i]
      if (!item || typeof item !== 'object') continue
      const rec = item as Record<string, unknown>
      const rawId =
        typeof rec.id === 'string' && rec.id.trim()
          ? rec.id.trim()
          : createUniqueId('team')
      const id = seenTeamIds.has(rawId) ? createUniqueId('team') : rawId
      seenTeamIds.add(id)
      const name =
        typeof rec.name === 'string' && rec.name.trim()
          ? rec.name.slice(0, MAX_TEAM_NAME_LENGTH)
          : defaultTeams[i % defaultTeams.length]?.name ?? `Team ${i + 1}`
      const score =
        typeof rec.score === 'number' && Number.isFinite(rec.score)
          ? Math.trunc(rec.score)
          : 0
      const color =
        typeof rec.color === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(rec.color)
          ? rec.color
          : TEAM_COLORS[validTeams.length % TEAM_COLORS.length]
      validTeams.push({ id, name, score, color })
    }
  }

  const targetScore =
    typeof obj.targetScore === 'number' && Number.isFinite(obj.targetScore)
      ? Math.max(0, Math.min(MAX_TARGET_SCORE, Math.floor(obj.targetScore)))
      : 0

  const validLogs: ScoreLogEntry[] = []
  if (Array.isArray(obj.logs)) {
    for (const entry of obj.logs.slice(0, MAX_LOGS)) {
      if (!entry || typeof entry !== 'object') continue
      const rec = entry as Record<string, unknown>
      const time = typeof rec.time === 'string' ? rec.time : ''
      const id =
        typeof rec.id === 'string' || typeof rec.id === 'number'
          ? String(rec.id)
          : createUniqueId('log')

      if (rec.kind === 'reset' && rec.previousScores && typeof rec.previousScores === 'object') {
        const scoresMap: Record<string, number> = Object.create(null)
        for (const [k, v] of Object.entries(rec.previousScores as Record<string, unknown>)) {
          if (typeof v === 'number' && Number.isFinite(v)) {
            scoresMap[k] = Math.trunc(v)
          }
        }
        validLogs.push({ kind: 'reset', id, previousScores: scoresMap, time })
      } else if (
        typeof rec.teamId === 'string' &&
        typeof rec.teamName === 'string' &&
        typeof rec.delta === 'number' &&
        Number.isFinite(rec.delta) &&
        typeof rec.nextScore === 'number' &&
        Number.isFinite(rec.nextScore)
      ) {
        validLogs.push({
          kind: 'delta',
          id,
          teamId: rec.teamId,
          teamName: rec.teamName.slice(0, MAX_TEAM_NAME_LENGTH),
          delta: Math.trunc(rec.delta),
          nextScore: Math.trunc(rec.nextScore),
          time,
        })
      }
    }
  }

  const totalEvents =
    typeof obj.totalEvents === 'number' &&
    Number.isFinite(obj.totalEvents) &&
    obj.totalEvents >= 0
      ? Math.floor(obj.totalEvents)
      : validLogs.filter((l) => l.kind === 'delta').length

  return {
    teams: validTeams.length > 0 ? validTeams : defaultTeams,
    targetScore,
    logs: validLogs,
    totalEvents,
    sortByRank: typeof obj.sortByRank === 'boolean' ? obj.sortByRank : false,
    soundEnabled: typeof obj.soundEnabled === 'boolean' ? obj.soundEnabled : true,
  }
}

interface Copy {
  defaultTeams: [string, string, string]
  fallbackTeamName: (n: number) => string
  settingsTitle: string
  settingsBtn: string
  addTeam: string
  teamPlaceholder: string
  targetScore: string
  targetGoalBadge: (n: number) => string
  sortByRank: string
  resetScores: string
  confirmResetScores: string
  undo: string
  exportCsv: string
  soundOn: string
  soundOff: string
  fullscreen: string
  exitFullscreen: string
  wakeActive: string
  leaderStat: string
  totalStat: string
  eventsStat: string
  winnerBanner: (names: string, score: number) => string
  shortcutHint: string
  historyTitle: string
  historyResetLabel: string
  tied: string
  clickToEditScore: string
  editTeamNameAria: (name: string) => string
  removeTeamAria: (name: string) => string
  cycleColorAria: (name: string) => string
  editScoreAria: (name: string) => string
  csvRank: string
  csvTeam: string
  csvScore: string
}

const COPY: Record<LocaleId, Copy> = {
  en: {
    defaultTeams: ['Team Alpha', 'Team Bravo', 'Team Gamma'],
    fallbackTeamName: (n) => `Team ${n}`,
    settingsTitle: 'Teams, Target & Export',
    settingsBtn: 'Settings',
    addTeam: 'Add Team',
    teamPlaceholder: 'New team / player name',
    targetScore: 'Winning Target (0 = off)',
    targetGoalBadge: (n) => `Goal: ${n}`,
    sortByRank: 'Rank',
    resetScores: 'Reset',
    confirmResetScores: 'Confirm Reset?',
    undo: 'Undo',
    exportCsv: 'Export CSV',
    soundOn: 'Sound On',
    soundOff: 'Muted',
    fullscreen: 'Fullscreen',
    exitFullscreen: 'Exit',
    wakeActive: 'Awake',
    leaderStat: 'Leader',
    totalStat: 'Total',
    eventsStat: 'Events',
    winnerBanner: (names, score) => `${names} reached the target (${score} pts)!`,
    shortcutHint:
      '1–9 (+1) · Shift+1–9 (-1) · F Fullscreen · Click any score to edit directly',
    historyTitle: 'Round & Score Log',
    historyResetLabel: 'Reset all scores to 0',
    tied: 'Tied',
    clickToEditScore: 'Click to edit score',
    editTeamNameAria: (name) => `Rename ${name}`,
    removeTeamAria: (name) => `Remove ${name}`,
    cycleColorAria: (name) => `Change color for ${name}`,
    editScoreAria: (name) => `Edit score for ${name}`,
    csvRank: 'Rank',
    csvTeam: 'Team',
    csvScore: 'Score',
  },
  'zh-CN': {
    defaultTeams: ['红队', '蓝队', '绿队'],
    fallbackTeamName: (n) => `队伍 ${n}`,
    settingsTitle: '队伍管理、目标分与导出',
    settingsBtn: '设置',
    addTeam: '新增队伍',
    teamPlaceholder: '输入新队伍或选手名称',
    targetScore: '获胜目标分（0 为不限）',
    targetGoalBadge: (n) => `目标 ${n} 分`,
    sortByRank: '排名',
    resetScores: '归零',
    confirmResetScores: '确认归零？',
    undo: '撤销',
    exportCsv: '导出 CSV',
    soundOn: '提示音开',
    soundOff: '已静音',
    fullscreen: '全屏',
    exitFullscreen: '退出全屏',
    wakeActive: '防熄屏',
    leaderStat: '领先',
    totalStat: '总分',
    eventsStat: '计分',
    winnerBanner: (names, score) => `恭喜 ${names} 达到目标分（${score} 分）！`,
    shortcutHint:
      '1–9 加1分 · Shift+1–9 减1分 · F 全屏 · 点击分数可直接编辑',
    historyTitle: '得分记录流水',
    historyResetLabel: '全部队伍分数已归零',
    tied: '平局',
    clickToEditScore: '点击直接修改分数',
    editTeamNameAria: (name) => `重命名 ${name}`,
    removeTeamAria: (name) => `删除 ${name}`,
    cycleColorAria: (name) => `切换 ${name} 的颜色`,
    editScoreAria: (name) => `修改 ${name} 的分数`,
    csvRank: '排名',
    csvTeam: '队伍',
    csvScore: '分数',
  },
  ja: {
    defaultTeams: ['赤チーム', '青チーム', '緑チーム'],
    fallbackTeamName: (n) => `チーム ${n}`,
    settingsTitle: 'チーム管理・目標スコア・出力',
    settingsBtn: '設定',
    addTeam: 'チーム追加',
    teamPlaceholder: '新しいチーム／プレイヤー名',
    targetScore: '目標スコア（0 で無制限）',
    targetGoalBadge: (n) => `目標 ${n}`,
    sortByRank: '順位順',
    resetScores: 'リセット',
    confirmResetScores: 'リセット確認',
    undo: '取消',
    exportCsv: 'CSV 書き出し',
    soundOn: '効果音オン',
    soundOff: 'ミュート',
    fullscreen: '全画面',
    exitFullscreen: '終了',
    wakeActive: 'スリープ防止',
    leaderStat: 'トップ',
    totalStat: '合計',
    eventsStat: '記録',
    winnerBanner: (names, score) => `${names} が目標スコア（${score} 点）に到達しました！`,
    shortcutHint:
      '1〜9 (+1) · Shift+1〜9 (-1) · F 全画面 · スコアをクリックで直接編集',
    historyTitle: 'スコア履歴',
    historyResetLabel: '全チームのスコアを 0 にリセット',
    tied: '同点',
    clickToEditScore: 'クリックしてスコアを編集',
    editTeamNameAria: (name) => `${name} の名前を編集`,
    removeTeamAria: (name) => `${name} を削除`,
    cycleColorAria: (name) => `${name} の色を変更`,
    editScoreAria: (name) => `${name} のスコアを編集`,
    csvRank: '順位',
    csvTeam: 'チーム',
    csvScore: 'スコア',
  },
}

function buildDefaultTeams(names: [string, string, string]): TeamEntry[] {
  return [
    { id: 'team-1', name: names[0], score: 0, color: TEAM_COLORS[0] },
    { id: 'team-2', name: names[1], score: 0, color: TEAM_COLORS[1] },
    { id: 'team-3', name: names[2], score: 0, color: TEAM_COLORS[2] },
  ]
}

export function ScoreboardTallyTool() {
  const copy = useLocalizedCopy(COPY)
  const stageRef = useRef<HTMLDivElement>(null)
  const newNameInputRef = useRef<HTMLInputElement>(null)
  const defaultTeamNamesRef = useRef(copy.defaultTeams)
  defaultTeamNamesRef.current = copy.defaultTeams

  const [teams, setTeams] = useState<TeamEntry[]>(() =>
    buildDefaultTeams(copy.defaultTeams),
  )
  const [logs, setLogs] = useState<ScoreLogEntry[]>([])
  const [totalEvents, setTotalEvents] = useState(0)
  const [newName, setNewName] = useState('')
  const [targetScore, setTargetScore] = useState(0)
  const [targetDraft, setTargetDraft] = useState('0')
  const [sortByRank, setSortByRank] = useState(false)
  const [soundEnabled, setSoundEnabled] = useState(true)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)
  const [editingScoreId, setEditingScoreId] = useState<string | null>(null)
  const [scoreDraft, setScoreDraft] = useState('')
  const [pulsedTeam, setPulsedTeam] = useState<{ id: string; seq: number } | null>(null)
  const [hydrated, setHydrated] = useState(false)

  const fullscreen = useFullscreenStage(stageRef)
  const wakeLock = useWakeLock(fullscreen.isFullscreen)

  // Live refs to prevent stale closures in keyboard shortcuts and rapid clicks
  const teamsRef = useRef(teams)
  teamsRef.current = teams
  const targetScoreRef = useRef(targetScore)
  targetScoreRef.current = targetScore
  const soundEnabledRef = useRef(soundEnabled)
  soundEnabledRef.current = soundEnabled
  const pulseTimerRef = useRef<number | null>(null)
  const resetConfirmTimerRef = useRef<number | null>(null)

  useEffect(() => {
    const raw = safeLoadStorage<unknown>(STORAGE_KEY, null)
    const defaults = buildDefaultTeams(defaultTeamNamesRef.current)
    const hydratedState = sanitizeStoredData(raw, defaults)
    teamsRef.current = hydratedState.teams
    setTeams(hydratedState.teams)
    setTargetScore(hydratedState.targetScore)
    setTargetDraft(String(hydratedState.targetScore))
    setLogs(hydratedState.logs)
    setTotalEvents(hydratedState.totalEvents)
    setSortByRank(hydratedState.sortByRank)
    setSoundEnabled(hydratedState.soundEnabled)
    setHydrated(true)

    return () => {
      if (pulseTimerRef.current !== null) window.clearTimeout(pulseTimerRef.current)
      if (resetConfirmTimerRef.current !== null) {
        window.clearTimeout(resetConfirmTimerRef.current)
      }
    }
  }, [])

  useEffect(() => {
    if (!hydrated) return
    const payload: PersistedScoreboard = {
      teams,
      targetScore,
      logs: logs.slice(0, MAX_LOGS),
      totalEvents,
      sortByRank,
      soundEnabled,
    }
    safeSaveStorage(STORAGE_KEY, payload)
  }, [teams, targetScore, logs, totalEvents, sortByRank, soundEnabled, hydrated])

  const triggerPulse = useCallback((teamId: string) => {
    setPulsedTeam((prev) => ({ id: teamId, seq: (prev?.seq ?? 0) + 1 }))
    if (pulseTimerRef.current !== null) {
      window.clearTimeout(pulseTimerRef.current)
    }
    pulseTimerRef.current = window.setTimeout(() => {
      setPulsedTeam(null)
    }, 240)
  }, [])

  const adjustScore = useCallback(
    (teamId: string, delta: number) => {
      if (!Number.isFinite(delta) || delta === 0) return
      const cleanDelta = Math.trunc(delta)
      const currentTeams = teamsRef.current
      const target = currentTeams.find((t) => t.id === teamId)
      if (!target) return

      const nextScore = target.score + cleanDelta
      const goal = targetScoreRef.current
      const reachedWin = goal > 0 && target.score < goal && nextScore >= goal

      const logEntry: ScoreLogEntry = {
        kind: 'delta',
        id: createUniqueId('log'),
        teamId,
        teamName: target.name,
        delta: cleanDelta,
        nextScore,
        time: new Date().toTimeString().slice(0, 8),
      }

      const nextTeams = currentTeams.map((t) =>
        t.id === teamId ? { ...t, score: nextScore } : t,
      )
      teamsRef.current = nextTeams
      setTeams(nextTeams)
      setLogs((prevLogs) => [logEntry, ...prevLogs].slice(0, MAX_LOGS))
      setTotalEvents((n) => n + 1)
      setConfirmReset(false)
      triggerPulse(teamId)

      try {
        if (reachedWin) playWinFanfareSound(!soundEnabledRef.current)
        else playWheelTickSound(!soundEnabledRef.current, cleanDelta > 0 ? 0.75 : 0.25)
      } catch {
        // ignore unavailable or restricted AudioContext
      }
    },
    [triggerPulse],
  )

  const slotIndexMap = useMemo(() => {
    const map = new Map<string, number>()
    teams.forEach((t, idx) => map.set(t.id, idx))
    return map
  }, [teams])

  const displayedTeams = useMemo(() => {
    if (!sortByRank) return teams
    return [...teams].sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score
      return (slotIndexMap.get(a.id) ?? 0) - (slotIndexMap.get(b.id) ?? 0)
    })
  }, [teams, sortByRank, slotIndexMap])

  // Keyboard shortcuts: 1-9 / Numpad 1-9 map to stable slot order (teams[idx]); F toggles fullscreen
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target) || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key.toLowerCase() === 'f') {
        e.preventDefault()
        fullscreen.toggle()
        return
      }
      const match = /^(?:Digit|Numpad)([1-9])$/.exec(e.code)
      if (!match) return
      const idx = Number(match[1]) - 1
      const team = teamsRef.current[idx]
      if (!team) return
      e.preventDefault()
      adjustScore(team.id, e.shiftKey ? -1 : 1)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [adjustScore, fullscreen])

  const handleAddTeam = () => {
    const current = teamsRef.current
    const trimmed =
      newName.trim().slice(0, MAX_TEAM_NAME_LENGTH) ||
      copy.fallbackTeamName(current.length + 1)
    const color = pickNextTeamColor(current)
    const nextTeams = [
      ...current,
      { id: createUniqueId('team'), name: trimmed, score: 0, color },
    ]
    teamsRef.current = nextTeams
    setTeams(nextTeams)
    setNewName('')
  }

  const handleRename = (id: string, name: string) => {
    const sliced = name.slice(0, MAX_TEAM_NAME_LENGTH)
    const nextTeams = teamsRef.current.map((t) =>
      t.id === id ? { ...t, name: sliced } : t,
    )
    teamsRef.current = nextTeams
    setTeams(nextTeams)
  }

  const handleRenameBlur = (id: string, slotIdx: number) => {
    const team = teamsRef.current.find((t) => t.id === id)
    if (!team) return
    const trimmed = team.name.trim()
    if (!trimmed) {
      handleRename(id, copy.fallbackTeamName(slotIdx + 1))
    } else if (trimmed !== team.name) {
      handleRename(id, trimmed)
    }
  }

  const handleCycleColor = (id: string) => {
    const nextTeams = teamsRef.current.map((t) =>
      t.id === id ? { ...t, color: getNextCycledColor(t.color) } : t,
    )
    teamsRef.current = nextTeams
    setTeams(nextTeams)
  }

  const handleRemove = (id: string) => {
    if (teamsRef.current.length <= 1) return
    if (editingScoreId === id) setEditingScoreId(null)
    const nextTeams = teamsRef.current.filter((t) => t.id !== id)
    teamsRef.current = nextTeams
    setTeams(nextTeams)
  }

  const startDirectScoreEdit = (team: TeamEntry) => {
    setEditingScoreId(team.id)
    setScoreDraft(String(team.score))
  }

  const commitDirectScoreEdit = (team: TeamEntry) => {
    setEditingScoreId(null)
    const trimmed = scoreDraft.trim()
    if (!trimmed) return
    const parsed = Number(trimmed)
    if (!Number.isFinite(parsed)) return
    const nextVal = Math.max(-999_999, Math.min(999_999, Math.trunc(parsed)))
    const delta = nextVal - team.score
    if (delta !== 0) {
      adjustScore(team.id, delta)
    }
  }

  const liveTeamIds = useMemo(() => new Set(teams.map((t) => t.id)), [teams])

  const hasUndoableEntry = useMemo(
    () =>
      logs.some(
        (entry) => entry.kind === 'reset' || liveTeamIds.has(entry.teamId),
      ),
    [logs, liveTeamIds],
  )

  const handleUndo = () => {
    const currentTeams = teamsRef.current
    const liveIds = new Set(currentTeams.map((t) => t.id))
    let indexToUndo = -1
    for (let i = 0; i < logs.length; i++) {
      const entry = logs[i]
      if (entry.kind === 'reset' || liveIds.has(entry.teamId)) {
        indexToUndo = i
        break
      }
    }
    if (indexToUndo === -1) return

    const targetEntry = logs[indexToUndo]
    const remainingLogs = logs.slice(indexToUndo + 1)
    setLogs(remainingLogs)

    if (targetEntry.kind === 'reset') {
      const nextTeams = currentTeams.map((t) =>
        Object.prototype.hasOwnProperty.call(targetEntry.previousScores, t.id)
          ? { ...t, score: targetEntry.previousScores[t.id] }
          : t,
      )
      teamsRef.current = nextTeams
      setTeams(nextTeams)
    } else {
      const nextTeams = currentTeams.map((t) =>
        t.id === targetEntry.teamId
          ? { ...t, score: t.score - targetEntry.delta }
          : t,
      )
      teamsRef.current = nextTeams
      setTeams(nextTeams)
      setTotalEvents((n) => Math.max(0, n - 1))
      triggerPulse(targetEntry.teamId)
    }
  }

  const handleResetScores = () => {
    if (!confirmReset) {
      setConfirmReset(true)
      if (resetConfirmTimerRef.current !== null) {
        window.clearTimeout(resetConfirmTimerRef.current)
      }
      resetConfirmTimerRef.current = window.setTimeout(() => {
        setConfirmReset(false)
      }, 4000)
      return
    }

    if (resetConfirmTimerRef.current !== null) {
      window.clearTimeout(resetConfirmTimerRef.current)
      resetConfirmTimerRef.current = null
    }
    setConfirmReset(false)

    const currentTeams = teamsRef.current
    const anyNonZero = currentTeams.some((t) => t.score !== 0)
    if (!anyNonZero) return

    const previousScores: Record<string, number> = Object.create(null)
    for (const t of currentTeams) {
      previousScores[t.id] = t.score
    }

    const resetEntry: ScoreLogEntry = {
      kind: 'reset',
      id: createUniqueId('log'),
      previousScores,
      time: new Date().toTimeString().slice(0, 8),
    }

    const nextTeams = currentTeams.map((t) => ({ ...t, score: 0 }))
    teamsRef.current = nextTeams
    setTeams(nextTeams)
    setLogs((prev) => [resetEntry, ...prev].slice(0, MAX_LOGS))
  }

  const handleTargetChange = (raw: string) => {
    setTargetDraft(raw)
    if (raw.trim() === '') {
      setTargetScore(0)
      return
    }
    const parsed = Number(raw)
    if (Number.isFinite(parsed) && parsed >= 0) {
      setTargetScore(Math.min(MAX_TARGET_SCORE, Math.floor(parsed)))
    }
  }

  const handleTargetBlur = () => {
    const trimmed = targetDraft.trim()
    if (!trimmed) {
      setTargetScore(0)
      setTargetDraft('0')
      return
    }
    const parsed = Number(trimmed)
    const clamped = Number.isFinite(parsed)
      ? Math.max(0, Math.min(MAX_TARGET_SCORE, Math.floor(parsed)))
      : 0
    setTargetScore(clamped)
    setTargetDraft(String(clamped))
  }

  const handleExportCsv = () => {
    const rows: Array<Array<string | number>> = [
      [copy.csvRank, copy.csvTeam, copy.csvScore],
      ...[...teams]
        .sort((a, b) => b.score - a.score)
        .map((t, i) => [i + 1, t.name, t.score]),
    ]
    exportCsvFile('panetool-scoreboard.csv', rows, { neutralizeFormulas: true })
    trackToolOutput('download')
  }

  const maxScore =
    teams.length > 0 ? Math.max(...teams.map((t) => t.score)) : 0
  const minScore =
    teams.length > 0 ? Math.min(...teams.map((t) => t.score)) : 0
  const hasScoreSpread = maxScore > minScore
  const allZero = teams.length > 0 && maxScore === 0 && minScore === 0
  const leaders = teams.filter((t) => t.score === maxScore)
  const totalPoints = teams.reduce((sum, t) => sum + t.score, 0)

  const winners = useMemo(() => {
    if (targetScore <= 0) return []
    const reached = teams.filter((t) => t.score >= targetScore)
    if (reached.length === 0) return []
    const topWinningScore = Math.max(...reached.map((t) => t.score))
    return reached.filter((t) => t.score === topWinningScore)
  }, [teams, targetScore])

  const leaderLabel =
    teams.length === 0 || allZero
      ? '—'
      : leaders.length === 1
        ? leaders[0].name
        : `${copy.tied} (${maxScore})`

  const openSettingsAndFocusAdd = () => {
    setSettingsOpen(true)
    window.requestAnimationFrame(() => {
      newNameInputRef.current?.focus()
    })
  }

  return (
    <div className="space-y-3">
      <div
        ref={stageRef}
        className={cn(
          !fullscreen.isFullscreen &&
            'lg:flex lg:min-h-[calc(100svh-11rem)] lg:flex-col',
          fullscreen.isFullscreen &&
            'fixed inset-0 z-[9999] flex min-h-[100dvh] flex-col overflow-y-auto bg-[var(--pt-bg)] px-[max(1rem,env(safe-area-inset-left))] py-[max(1.25rem,env(safe-area-inset-top))] sm:p-8',
        )}
      >
        <ToolPanel
          className={cn(
            fullscreen.isFullscreen
              ? 'mx-auto flex w-full max-w-6xl flex-1 flex-col'
              : 'lg:flex lg:flex-1 lg:flex-col',
          )}
        >
          {/* Compact Single-Row Control Bar (Telemetry on Left, Controls on Right) */}
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pt-border-subtle)] pb-2.5">
            <div className="flex flex-wrap items-center gap-2">
              {fullscreen.isFullscreen && wakeLock.active && (
                <ToolBadge tone="success">{copy.wakeActive}</ToolBadge>
              )}
              {targetScore > 0 && (
                <ToolBadge tone="accent2">{copy.targetGoalBadge(targetScore)}</ToolBadge>
              )}
              {!allZero && (
                <ToolBadge tone="accent">
                  <Trophy className="h-3 w-3" />
                  <span className="max-w-[140px] truncate">{leaderLabel}</span>
                </ToolBadge>
              )}
              <span className="pt-mono text-xs tabular-nums text-[var(--pt-ink-muted)]">
                {copy.totalStat}: <strong className="text-[var(--pt-ink)]">{totalPoints}</strong>
                {' · '}
                {copy.eventsStat}: <strong className="text-[var(--pt-ink)]">{totalEvents}</strong>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <ToolButton
                variant={sortByRank ? 'primary' : 'ghost'}
                size="sm"
                aria-pressed={sortByRank}
                onClick={() => setSortByRank((v) => !v)}
              >
                <ArrowUpDown className="h-3.5 w-3.5" />
                <span>{copy.sortByRank}</span>
              </ToolButton>
              <ToolButton
                variant="ghost"
                size="sm"
                onClick={handleUndo}
                disabled={!hasUndoableEntry}
              >
                <Undo2 className="h-3.5 w-3.5" />
                <span>{copy.undo}</span>
              </ToolButton>
              <ToolButton
                variant={confirmReset ? 'primary' : 'ghost'}
                size="sm"
                onClick={handleResetScores}
                disabled={allZero && !confirmReset}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>
                  {confirmReset ? copy.confirmResetScores : copy.resetScores}
                </span>
              </ToolButton>
              <ToolButton
                variant="ghost"
                size="sm"
                aria-label={soundEnabled ? copy.soundOn : copy.soundOff}
                title={soundEnabled ? copy.soundOn : copy.soundOff}
                onClick={() => setSoundEnabled((v) => !v)}
              >
                {soundEnabled ? (
                  <Volume2 className="h-3.5 w-3.5" />
                ) : (
                  <VolumeX className="h-3.5 w-3.5" />
                )}
              </ToolButton>
              {!fullscreen.isFullscreen && (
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
              )}
              <ToolButton
                variant={fullscreen.isFullscreen ? 'primary' : 'secondary'}
                size="sm"
                onClick={fullscreen.toggle}
              >
                {fullscreen.isFullscreen ? (
                  <Minimize2 className="h-3.5 w-3.5" />
                ) : (
                  <Maximize2 className="h-3.5 w-3.5" />
                )}
                <span>
                  {fullscreen.isFullscreen ? copy.exitFullscreen : copy.fullscreen}
                </span>
              </ToolButton>
            </div>
          </div>

          {/* Progressive Settings Tray (Add Team, Winning Target, CSV Export) */}
          {!fullscreen.isFullscreen && settingsOpen && (
            <div className="mb-4 space-y-3 rounded-[var(--pt-radius-card)] border border-[var(--pt-border-subtle)] bg-[var(--pt-surface-alt)] p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="pt-label text-[var(--pt-ink-muted)]">
                  {copy.settingsTitle}
                </span>
                <button
                  type="button"
                  aria-label={copy.settingsBtn}
                  onClick={() => setSettingsOpen(false)}
                  className="cursor-pointer rounded-full p-1 text-[var(--pt-ink-muted)] transition-colors hover:text-[var(--pt-ink)]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_auto_200px_auto] sm:items-end">
                <ToolField label={copy.addTeam}>
                  <ToolInput
                    ref={newNameInputRef}
                    size="sm"
                    value={newName}
                    maxLength={MAX_TEAM_NAME_LENGTH}
                    onChange={(e) => setNewName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleAddTeam()
                    }}
                    placeholder={copy.teamPlaceholder}
                  />
                </ToolField>
                <ToolButton variant="primary" size="sm" onClick={handleAddTeam}>
                  <Plus className="h-3.5 w-3.5" />
                  <span>{copy.addTeam}</span>
                </ToolButton>
                <ToolField label={copy.targetScore}>
                  <ToolInput
                    size="sm"
                    type="number"
                    min={0}
                    max={MAX_TARGET_SCORE}
                    value={targetDraft}
                    onChange={(e) => handleTargetChange(e.target.value)}
                    onBlur={handleTargetBlur}
                  />
                </ToolField>
                <ToolButton variant="secondary" size="sm" onClick={handleExportCsv}>
                  <Download className="h-3.5 w-3.5" />
                  <span>{copy.exportCsv}</span>
                </ToolButton>
              </div>
            </div>
          )}

          {/* Centered Scoreboard Stage */}
          <div className="flex flex-1 flex-col justify-center space-y-4 py-1">
            {winners.length > 0 && (
              <div
                role="status"
                aria-live="polite"
                className="flex items-center gap-2.5 border border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] px-4 py-3 text-sm font-semibold text-[var(--pt-ink)]"
                style={{ borderRadius: 'var(--pt-radius-input)' }}
              >
                <Trophy className="h-5 w-5 shrink-0 text-[var(--pt-accent)]" />
                <span>
                  {copy.winnerBanner(
                    winners.map((w) => w.name).join(' & '),
                    winners[0].score,
                  )}
                </span>
              </div>
            )}

            {/* Team Cards Grid */}
            <div
              className={cn(
                'grid grid-cols-1 gap-3.5 sm:grid-cols-2',
                teams.length === 1
                  ? 'mx-auto w-full max-w-md sm:grid-cols-1'
                  : teams.length === 2
                    ? 'lg:grid-cols-2'
                    : 'lg:grid-cols-3',
              )}
            >
              {displayedTeams.map((team, displayIdx) => {
                const slotIdx = slotIndexMap.get(team.id) ?? displayIdx
                const isLeader =
                  teams.length > 1 && hasScoreSpread && team.score === maxScore
                const isPulsing = pulsedTeam?.id === team.id
                const pct =
                  targetScore > 0
                    ? Math.max(0, Math.min(100, (team.score / targetScore) * 100))
                    : 0
                const isEditingScore = editingScoreId === team.id

                return (
                  <div
                    key={team.id}
                    className={cn(
                      'flex flex-col justify-between gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] p-4 lg:p-5',
                      fullscreen.isFullscreen && 'p-6 lg:p-7',
                    )}
                    style={{
                      borderRadius: 'var(--pt-radius-card)',
                      borderTopWidth: '4px',
                      borderTopColor: team.color,
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 flex-1 items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleCycleColor(team.id)}
                          aria-label={copy.cycleColorAria(team.name)}
                          title={copy.cycleColorAria(team.name)}
                          className="h-3.5 w-3.5 shrink-0 cursor-pointer rounded-full border border-black/15 transition-transform hover:scale-110"
                          style={{ backgroundColor: team.color }}
                        />
                        {slotIdx < 9 && (
                          <kbd
                            title={`Shortcut: ${slotIdx + 1}`}
                            className="shrink-0 rounded border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-1.5 py-0.5 pt-mono text-[11px] font-bold leading-none text-[var(--pt-ink-muted)]"
                          >
                            {slotIdx + 1}
                          </kbd>
                        )}
                        {sortByRank && (
                          <span className="shrink-0 pt-mono text-xs font-bold text-[var(--pt-accent)]">
                            #{displayIdx + 1}
                          </span>
                        )}
                        <div className="group flex min-w-0 flex-1 items-center gap-1">
                          <input
                            value={team.name}
                            maxLength={MAX_TEAM_NAME_LENGTH}
                            aria-label={copy.editTeamNameAria(team.name)}
                            onChange={(e) => handleRename(team.id, e.target.value)}
                            onBlur={() => handleRenameBlur(team.id, slotIdx)}
                            className={cn(
                              'min-w-0 flex-1 rounded px-1 py-0.5 bg-transparent pt-display font-bold text-[var(--pt-ink)] outline-none transition-colors hover:bg-[var(--pt-surface-alt)] focus:bg-[var(--pt-surface-alt)] focus:ring-1 focus:ring-[var(--pt-accent)]',
                              fullscreen.isFullscreen ? 'text-xl' : 'text-base',
                            )}
                          />
                          <Pencil
                            aria-hidden="true"
                            className="h-3 w-3 shrink-0 text-[var(--pt-ink-muted)] opacity-0 transition-opacity group-hover:opacity-70"
                          />
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        {isLeader && (
                          <Trophy className="h-4 w-4 text-[var(--pt-accent)]" />
                        )}
                        {!fullscreen.isFullscreen && (
                          <button
                            type="button"
                            onClick={() => handleRemove(team.id)}
                            disabled={teams.length <= 1}
                            className="cursor-pointer p-1 text-[var(--pt-ink-muted)] hover:text-[var(--pt-danger)] disabled:opacity-30"
                            aria-label={copy.removeTeamAria(team.name)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="py-3 text-center lg:py-5">
                      {isEditingScore ? (
                        <input
                          type="number"
                          autoFocus
                          value={scoreDraft}
                          aria-label={copy.editScoreAria(team.name)}
                          onChange={(e) => setScoreDraft(e.target.value)}
                          onBlur={() => commitDirectScoreEdit(team)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              commitDirectScoreEdit(team)
                            } else if (e.key === 'Escape') {
                              setEditingScoreId(null)
                            }
                          }}
                          className={cn(
                            'pt-input mx-auto w-32 text-center pt-mono font-extrabold tabular-nums',
                            fullscreen.isFullscreen ? 'text-4xl py-2' : 'text-3xl py-1',
                          )}
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={() => startDirectScoreEdit(team)}
                          title={copy.clickToEditScore}
                          aria-label={copy.editScoreAria(team.name)}
                          className={cn(
                            'inline-block cursor-pointer rounded px-3 py-0.5 pt-mono font-extrabold tracking-tight text-[var(--pt-ink)] tabular-nums transition-transform duration-200 hover:bg-[var(--pt-surface-alt)]',
                            fullscreen.isFullscreen
                              ? 'text-[clamp(3.6rem,9vw,6.5rem)] leading-none'
                              : 'text-5xl lg:text-6xl leading-none',
                            isPulsing && 'scale-110 text-[var(--pt-accent)]',
                          )}
                        >
                          {team.score}
                        </button>
                      )}
                      {targetScore > 0 && (
                        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[var(--pt-surface-alt)]">
                          <div
                            className="h-full transition-all duration-200"
                            style={{ width: `${pct}%`, backgroundColor: team.color }}
                          />
                        </div>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <div className="grid grid-cols-2 gap-1.5">
                        <ToolButton
                          variant="secondary"
                          size="sm"
                          onClick={() => adjustScore(team.id, -1)}
                        >
                          <Minus className="h-3.5 w-3.5" />1
                        </ToolButton>
                        <ToolButton
                          variant="primary"
                          size="sm"
                          onClick={() => adjustScore(team.id, 1)}
                        >
                          <Plus className="h-3.5 w-3.5" />1
                        </ToolButton>
                      </div>
                      <div className="grid grid-cols-4 gap-1.5">
                        <ToolButton
                          variant="ghost"
                          size="sm"
                          onClick={() => adjustScore(team.id, -5)}
                        >
                          -5
                        </ToolButton>
                        <ToolButton
                          variant="secondary"
                          size="sm"
                          onClick={() => adjustScore(team.id, 2)}
                        >
                          +2
                        </ToolButton>
                        <ToolButton
                          variant="secondary"
                          size="sm"
                          onClick={() => adjustScore(team.id, 3)}
                        >
                          +3
                        </ToolButton>
                        <ToolButton
                          variant="secondary"
                          size="sm"
                          onClick={() => adjustScore(team.id, 5)}
                        >
                          +5
                        </ToolButton>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>

            {!fullscreen.isFullscreen && (
              <div className="flex justify-center pt-1">
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={openSettingsAndFocusAdd}
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{copy.addTeam}</span>
                </ToolButton>
              </div>
            )}
          </div>
        </ToolPanel>
      </div>

      {/* Keyboard Hints (outside the tool panel for a distraction-free first screen) */}
      <p className="px-1 text-center pt-mono text-xs text-[var(--pt-ink-muted)]">
        {copy.shortcutHint}
      </p>

      {/* Round & Score Log (shown once scoring begins; zero empty placeholder clutter) */}
      {logs.length > 0 && (
        <ToolPanel title={copy.historyTitle}>
          <div className="flex flex-wrap gap-2">
            {logs.slice(0, 24).map((entry) =>
              entry.kind === 'reset' ? (
                <ToolBadge key={entry.id} tone="accent2">
                  <span className="pt-mono">
                    {entry.time} · {copy.historyResetLabel}
                  </span>
                </ToolBadge>
              ) : (
                <ToolBadge key={entry.id} tone={entry.delta > 0 ? 'success' : 'neutral'}>
                  <span className="pt-mono">
                    {entry.time} · {entry.teamName}{' '}
                    {entry.delta > 0 ? `+${entry.delta}` : entry.delta} →{' '}
                    {entry.nextScore}
                  </span>
                </ToolBadge>
              ),
            )}
          </div>
        </ToolPanel>
      )}
    </div>
  )
}
