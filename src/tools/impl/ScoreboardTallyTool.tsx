import {
  ArrowUpDown,
  Download,
  Minus,
  Plus,
  RotateCcw,
  Trash2,
  Trophy,
  Undo2,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { downloadBlob } from '#/tools/image/imageUtils'
import { playWheelTickSound, playWinFanfareSound } from '#/tools/random/randomSound'

interface TeamEntry {
  id: string
  name: string
  score: number
  color: string
}

interface ScoreLogEntry {
  id: number
  teamId: string
  teamName: string
  delta: number
  nextScore: number
  time: string
}

const STORAGE_KEY = 'panetool:scoreboard:v1'

const TEAM_COLORS = [
  '#E0245E',
  '#2563EB',
  '#059669',
  '#D97706',
  '#7C3AED',
  '#0891B2',
  '#DC2626',
  '#4F46E5',
]

const DEFAULT_TEAMS: TeamEntry[] = [
  { id: 'team-1', name: 'Team Alpha', score: 0, color: TEAM_COLORS[0] },
  { id: 'team-2', name: 'Team Bravo', score: 0, color: TEAM_COLORS[1] },
  { id: 'team-3', name: 'Team Gamma', score: 0, color: TEAM_COLORS[2] },
]

interface Copy {
  eyebrow: string
  title: string
  addTeam: string
  teamPlaceholder: string
  targetScore: string
  targetNone: string
  sortByRank: string
  resetScores: string
  undo: string
  exportCsv: string
  soundOn: string
  soundOff: string
  leaderStat: string
  totalStat: string
  eventsStat: string
  winnerBanner: (name: string, score: number) => string
  shortcutHint: string
  historyTitle: string
  historyEmpty: string
  tied: string
}

const COPY: Record<LocaleId, Copy> = {
  en: {
    eyebrow: 'R-13 · Live Tally & Match Scorer',
    title: 'Multi-Team Scoreboard',
    addTeam: 'Add Team',
    teamPlaceholder: 'New team / player name',
    targetScore: 'Winning Target (0 = off)',
    targetNone: 'Open-ended',
    sortByRank: 'Sort by Rank',
    resetScores: 'Reset All to 0',
    undo: 'Undo',
    exportCsv: 'Export CSV',
    soundOn: 'Sound On',
    soundOff: 'Muted',
    leaderStat: 'Leader',
    totalStat: 'Total Points',
    eventsStat: 'Score Events',
    winnerBanner: (name, score) => `${name} reached the target (${score} pts)!`,
    shortcutHint: 'Shortcuts: Press 1–9 to +1 for that team, Shift + 1–9 to -1.',
    historyTitle: 'Round & Score Log',
    historyEmpty: 'Tap +1 / +2 / +5 or press keys 1–9 to start keeping score.',
    tied: 'Tied',
  },
  'zh-CN': {
    eyebrow: 'R-13 · 桌游竞赛实时计分',
    title: '多队伍计分板与计数器',
    addTeam: '新增队伍',
    teamPlaceholder: '输入新队伍或选手名称',
    targetScore: '获胜目标分（0 为不限）',
    targetNone: '无限模式',
    sortByRank: '按排名排序',
    resetScores: '全部归零',
    undo: '撤销上一步',
    exportCsv: '导出 CSV',
    soundOn: '提示音开',
    soundOff: '已静音',
    leaderStat: '当前领先',
    totalStat: '全场总分',
    eventsStat: '计分次数',
    winnerBanner: (name, score) => `恭喜 ${name} 率先达到目标分（${score} 分）！`,
    shortcutHint: '快捷键：按数字键 1–9 为对应顺序队伍 +1，按 Shift + 1–9 为其 -1。',
    historyTitle: '得分记录流水',
    historyEmpty: '点击 +1 / +2 / +5 或按键盘数字 1–9 即可开始计分。',
    tied: '平局',
  },
  ja: {
    eyebrow: 'R-13 · ライブ得点板＆カウンター',
    title: 'マルチチーム得点板',
    addTeam: 'チーム追加',
    teamPlaceholder: '新しいチーム／プレイヤー名',
    targetScore: '目標スコア（0 で無制限）',
    targetNone: '無制限',
    sortByRank: '順位順で並べる',
    resetScores: '全員 0 にリセット',
    undo: '直前を取消',
    exportCsv: 'CSV 書き出し',
    soundOn: '効果音オン',
    soundOff: 'ミュート',
    leaderStat: 'トップ',
    totalStat: '合計スコア',
    eventsStat: '記録回数',
    winnerBanner: (name, score) => `${name} が目標スコア（${score} 点）に到達しました！`,
    shortcutHint: 'ショートカット: 1〜9 キーで各チームに +1、Shift + 1〜9 で -1。',
    historyTitle: 'スコア履歴',
    historyEmpty: '+1 / +2 / +5 を押すか、1〜9 キーでカウントを開始します。',
    tied: '同点',
  },
}

export function ScoreboardTallyTool() {
  const copy = useLocalizedCopy(COPY)
  const [teams, setTeams] = useState<TeamEntry[]>(DEFAULT_TEAMS)
  const [logs, setLogs] = useState<ScoreLogEntry[]>([])
  const [newName, setNewName] = useState('')
  const [targetScore, setTargetScore] = useState(0)
  const [sortByRank, setSortByRank] = useState(false)
  const [soundEnabled, setSoundEnabled] = useState(true)
  const [hydrated, setHydrated] = useState(false)

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY)
      if (raw) {
        const parsed = JSON.parse(raw) as { teams?: TeamEntry[]; targetScore?: number }
        if (Array.isArray(parsed.teams) && parsed.teams.length > 0) {
          setTeams(parsed.teams)
        }
        if (typeof parsed.targetScore === 'number') {
          setTargetScore(parsed.targetScore)
        }
      }
    } catch {
      // ignore storage errors
    }
    setHydrated(true)
  }, [])

  useEffect(() => {
    if (!hydrated) return
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ teams, targetScore }))
    } catch {
      // ignore storage errors
    }
  }, [teams, targetScore, hydrated])

  const adjustScore = useCallback(
    (teamId: string, delta: number) => {
      const target = teams.find((t) => t.id === teamId)
      if (!target) return
      const nextScore = target.score + delta
      const reachedWin =
        targetScore > 0 && target.score < targetScore && nextScore >= targetScore
      const logEntry: ScoreLogEntry = {
        id: Date.now() + Math.floor(Math.random() * 1000),
        teamId,
        teamName: target.name,
        delta,
        nextScore,
        time: new Date().toTimeString().slice(0, 8),
      }

      setTeams((prev) =>
        prev.map((t) => (t.id === teamId ? { ...t, score: t.score + delta } : t)),
      )
      setLogs((prevLogs) => [logEntry, ...prevLogs].slice(0, 40))

      try {
        if (reachedWin) playWinFanfareSound(!soundEnabled)
        else playWheelTickSound(!soundEnabled, delta > 0 ? 0.75 : 0.25)
      } catch {
        // ignore unavailable or restricted AudioContext
      }
    },
    [teams, soundEnabled, targetScore],
  )

  const displayedTeams = useMemo(() => {
    if (!sortByRank) return teams
    return [...teams].sort((a, b) => b.score - a.score)
  }, [teams, sortByRank])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) {
        return
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const match = /^Digit([1-9])$/.exec(e.code)
      if (!match) return
      const idx = Number(match[1]) - 1
      const team = displayedTeams[idx]
      if (!team) return
      e.preventDefault()
      adjustScore(team.id, e.shiftKey ? -1 : 1)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [displayedTeams, adjustScore])

  const handleAddTeam = () => {
    const trimmed = newName.trim() || `Team ${teams.length + 1}`
    const color = TEAM_COLORS[teams.length % TEAM_COLORS.length]
    setTeams((prev) => [
      ...prev,
      { id: `team-${Date.now()}`, name: trimmed, score: 0, color },
    ])
    setNewName('')
  }

  const handleRename = (id: string, name: string) => {
    setTeams((prev) => prev.map((t) => (t.id === id ? { ...t, name } : t)))
  }

  const handleRemove = (id: string) => {
    setTeams((prev) => (prev.length <= 1 ? prev : prev.filter((t) => t.id !== id)))
  }

  const handleUndo = () => {
    const [latest, ...rest] = logs
    if (!latest) return
    setLogs(rest)
    setTeams((prev) =>
      prev.map((t) => (t.id === latest.teamId ? { ...t, score: t.score - latest.delta } : t)),
    )
  }

  const handleResetScores = () => {
    setTeams((prev) => prev.map((t) => ({ ...t, score: 0 })))
    setLogs([])
  }

  const handleExportCsv = () => {
    const rows = [
      ['Rank', 'Team', 'Score'],
      ...[...teams]
        .sort((a, b) => b.score - a.score)
        .map((t, i) => [String(i + 1), `"${t.name.replace(/"/g, '""')}"`, String(t.score)]),
    ]
    const csv = rows.map((r) => r.join(',')).join('\n')
    downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), 'panetool-scoreboard.csv')
  }

  const maxScore = Math.max(...teams.map((t) => t.score))
  const leaders = teams.filter((t) => t.score === maxScore)
  const totalPoints = teams.reduce((sum, t) => sum + t.score, 0)
  const winner =
    targetScore > 0
      ? [...teams].filter((t) => t.score >= targetScore).sort((a, b) => b.score - a.score)[0]
      : undefined
  const leaderLabel =
    teams.length === 0 ? '—' : leaders.length === 1 ? leaders[0].name : `${copy.tied} (${maxScore})`

  return (
    <div className="space-y-5">
      <ToolPanel
        eyebrow={copy.eyebrow}
        title={copy.title}
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            <ToolButton variant="secondary" size="sm" onClick={() => setSoundEnabled((v) => !v)}>
              {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
              <span>{soundEnabled ? copy.soundOn : copy.soundOff}</span>
            </ToolButton>
            <ToolButton
              variant={sortByRank ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => setSortByRank((v) => !v)}
            >
              <ArrowUpDown className="h-3.5 w-3.5" />
              <span>{copy.sortByRank}</span>
            </ToolButton>
            <ToolButton variant="secondary" size="sm" onClick={handleUndo} disabled={logs.length === 0}>
              <Undo2 className="h-3.5 w-3.5" />
              <span>{copy.undo}</span>
            </ToolButton>
            <ToolButton variant="ghost" size="sm" onClick={handleResetScores}>
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{copy.resetScores}</span>
            </ToolButton>
            <ToolButton variant="secondary" size="sm" onClick={handleExportCsv}>
              <Download className="h-3.5 w-3.5" />
              <span>{copy.exportCsv}</span>
            </ToolButton>
          </div>
        }
      >
        <div className="space-y-4">
          {winner && (
            <div
              className="flex items-center gap-2.5 border border-[var(--pt-accent)] bg-[var(--pt-accent-soft)] px-4 py-3 text-sm font-semibold text-[var(--pt-ink)]"
              style={{ borderRadius: 'var(--pt-radius-input)' }}
            >
              <Trophy className="h-5 w-5 shrink-0 text-[var(--pt-accent)]" />
              <span>{copy.winnerBanner(winner.name, winner.score)}</span>
            </div>
          )}

          {/* Team Cards Grid */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {displayedTeams.map((team, idx) => {
              const isLeader = teams.length > 1 && team.score === maxScore && maxScore > 0
              const pct =
                targetScore > 0 ? Math.max(0, Math.min(100, (team.score / targetScore) * 100)) : 0
              return (
                <div
                  key={team.id}
                  className="flex flex-col justify-between gap-3 border border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] p-4"
                  style={{
                    borderRadius: 'var(--pt-radius-card)',
                    borderTopWidth: '4px',
                    borderTopColor: team.color,
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 flex-1 items-center gap-2">
                      <span className="pt-mono text-xs font-bold text-[var(--pt-ink-muted)]">
                        #{idx + 1}
                      </span>
                      <input
                        value={team.name}
                        onChange={(e) => handleRename(team.id, e.target.value)}
                        className="min-w-0 flex-1 bg-transparent pt-display text-base font-bold text-[var(--pt-ink)] outline-none focus:underline"
                      />
                    </div>
                    <div className="flex items-center gap-1">
                      {isLeader && <Trophy className="h-4 w-4 text-[var(--pt-accent)]" />}
                      <button
                        type="button"
                        onClick={() => handleRemove(team.id)}
                        disabled={teams.length <= 1}
                        className="cursor-pointer p-1 text-[var(--pt-ink-muted)] hover:text-[var(--pt-danger)] disabled:opacity-30"
                        aria-label="Remove team"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="py-2 text-center">
                    <div className="pt-mono text-5xl font-extrabold tracking-tight text-[var(--pt-ink)] tabular-nums">
                      {team.score}
                    </div>
                    {targetScore > 0 && (
                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--pt-surface-alt)]">
                        <div
                          className="h-full transition-all duration-200"
                          style={{ width: `${pct}%`, backgroundColor: team.color }}
                        />
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-4 gap-1.5">
                    <ToolButton variant="secondary" size="sm" onClick={() => adjustScore(team.id, -1)}>
                      <Minus className="h-3.5 w-3.5" />1
                    </ToolButton>
                    <ToolButton variant="primary" size="sm" onClick={() => adjustScore(team.id, 1)}>
                      <Plus className="h-3.5 w-3.5" />1
                    </ToolButton>
                    <ToolButton variant="secondary" size="sm" onClick={() => adjustScore(team.id, 2)}>
                      +2
                    </ToolButton>
                    <ToolButton variant="secondary" size="sm" onClick={() => adjustScore(team.id, 5)}>
                      +5
                    </ToolButton>
                  </div>
                </div>
              )
            })}
          </div>

          {/* Add Team & Target Score Controls */}
          <div className="grid grid-cols-1 gap-3 border-t border-[var(--pt-border-subtle)] pt-4 sm:grid-cols-[minmax(0,1fr)_auto_220px] sm:items-end">
            <ToolField label={copy.addTeam}>
              <ToolInput
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleAddTeam()
                }}
                placeholder={copy.teamPlaceholder}
              />
            </ToolField>
            <ToolButton variant="primary" onClick={handleAddTeam}>
              <Plus className="h-4 w-4" />
              <span>{copy.addTeam}</span>
            </ToolButton>
            <ToolField label={copy.targetScore}>
              <ToolInput
                type="number"
                min={0}
                max={9999}
                value={targetScore}
                onChange={(e) => setTargetScore(Math.max(0, Number(e.target.value) || 0))}
              />
            </ToolField>
          </div>

          <p className="text-xs text-[var(--pt-ink-muted)]">{copy.shortcutHint}</p>

          <div className="grid grid-cols-3 gap-2.5">
            <StatTile label={copy.leaderStat} value={leaderLabel} />
            <StatTile label={copy.totalStat} value={totalPoints} />
            <StatTile label={copy.eventsStat} value={logs.length} />
          </div>
        </div>
      </ToolPanel>

      <ToolPanel title={copy.historyTitle}>
        {logs.length === 0 ? (
          <p className="py-4 text-center text-xs text-[var(--pt-ink-muted)]">{copy.historyEmpty}</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {logs.slice(0, 20).map((entry) => (
              <ToolBadge key={entry.id} tone={entry.delta > 0 ? 'success' : 'neutral'}>
                <span className="pt-mono">
                  {entry.time} · {entry.teamName} {entry.delta > 0 ? `+${entry.delta}` : entry.delta} →{' '}
                  {entry.nextScore}
                </span>
              </ToolBadge>
            ))}
          </div>
        )}
      </ToolPanel>
    </div>
  )
}
