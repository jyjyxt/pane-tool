import {
  CheckCircle2,
  Download,
  RotateCcw,
  Shuffle,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
  ToolTextarea,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'
import { downloadBlob } from '#/tools/image/imageUtils'

type TournamentMode = 'single-elim' | 'round-robin'

interface MatchNode {
  id: string
  round: number
  index: number
  playerA: string | null
  playerB: string | null
  winner: string | null
  isBye: boolean
}

interface RoundRobinMatch {
  id: string
  round: number
  home: string
  away: string
  result: 'pending' | 'home' | 'away' | 'draw'
}

const DEFAULT_PARTICIPANTS = [
  'Alpha Wolves',
  'Neon Falcons',
  'Pixel Knights',
  'Solar Bears',
  'Cyber Foxes',
  'Quantum Owls',
  'Velvet Tigers',
  'Nova Sharks',
].join('\n')

function nextPowerOfTwo(n: number): number {
  let p = 2
  while (p < n) p *= 2
  return p
}

/** Standard NCAA-style seeding order: [1, 8, 4, 5, 2, 7, 3, 6] for 8 slots */
function buildSeedOrder(size: number): number[] {
  let order = [1, 2]
  while (order.length < size) {
    const nextSize = order.length * 2
    const expanded: number[] = []
    for (const seed of order) {
      expanded.push(seed, nextSize + 1 - seed)
    }
    order = expanded
  }
  return order
}

function buildSingleElimination(
  players: string[],
  picks: Record<string, 'A' | 'B'>,
): { rounds: MatchNode[][]; champion: string | null } {
  if (players.length < 2) return { rounds: [], champion: players[0] ?? null }
  const bracketSize = nextPowerOfTwo(players.length)
  const totalRounds = Math.log2(bracketSize)
  const seedOrder = buildSeedOrder(bracketSize)

  const slots: Array<string | null> = seedOrder.map((seed) => players[seed - 1] ?? null)
  const rounds: MatchNode[][] = []

  // Round 0
  const r0: MatchNode[] = []
  for (let i = 0; i < bracketSize / 2; i++) {
    const playerA = slots[i * 2]
    const playerB = slots[i * 2 + 1]
    const id = `R0-M${i}`
    const isBye = (playerA === null) !== (playerB === null)
    let winner: string | null = null
    if (playerA && !playerB) winner = playerA
    else if (!playerA && playerB) winner = playerB
    else if (playerA && playerB) {
      if (picks[id] === 'A') winner = playerA
      else if (picks[id] === 'B') winner = playerB
    }
    r0.push({ id, round: 0, index: i, playerA, playerB, winner, isBye })
  }
  rounds.push(r0)

  // Subsequent rounds
  for (let r = 1; r < totalRounds; r++) {
    const prev = rounds[r - 1]
    const cur: MatchNode[] = []
    for (let i = 0; i < prev.length / 2; i++) {
      const mA = prev[i * 2]
      const mB = prev[i * 2 + 1]
      const playerA = mA.winner
      const playerB = mB.winner
      const id = `R${r}-M${i}`
      let winner: string | null = null
      if (playerA && playerB) {
        if (picks[id] === 'A') winner = playerA
        else if (picks[id] === 'B') winner = playerB
      }
      cur.push({ id, round: r, index: i, playerA, playerB, winner, isBye: false })
    }
    rounds.push(cur)
  }

  const finalRound = rounds[rounds.length - 1]
  return { rounds, champion: finalRound?.[0]?.winner ?? null }
}

/** Circle (Berger) method round-robin schedule */
function buildRoundRobin(players: string[], doubleLeg: boolean): RoundRobinMatch[][] {
  if (players.length < 2) return []
  const list: Array<string | null> = [...players]
  if (list.length % 2 === 1) list.push(null)
  const n = list.length
  const totalSingleRounds = n - 1
  const rounds: RoundRobinMatch[][] = []

  const arr = [...list]
  for (let r = 0; r < totalSingleRounds; r++) {
    const matches: RoundRobinMatch[] = []
    for (let i = 0; i < n / 2; i++) {
      const a = arr[i]
      const b = arr[n - 1 - i]
      if (a && b) {
        const swap = i === 0 && r % 2 === 1
        matches.push({
          id: `RR-${r}-${i}`,
          round: r + 1,
          home: swap ? b : a,
          away: swap ? a : b,
          result: 'pending',
        })
      }
    }
    rounds.push(matches)
    const last = arr.pop()!
    arr.splice(1, 0, last)
  }

  if (doubleLeg) {
    const secondHalf = rounds.map((matches, idx) =>
      matches.map((m, i) => ({
        id: `RR-${totalSingleRounds + idx}-${i}`,
        round: totalSingleRounds + idx + 1,
        home: m.away,
        away: m.home,
        result: 'pending' as const,
      })),
    )
    return [...rounds, ...secondHalf]
  }
  return rounds
}

function getRoundName(roundIdx: number, totalRounds: number, locale: LocaleId): string {
  const fromEnd = totalRounds - 1 - roundIdx
  if (locale === 'zh-CN') {
    if (fromEnd === 0) return '决赛'
    if (fromEnd === 1) return '半决赛'
    if (fromEnd === 2) return '四分之一决赛'
    return `第 ${roundIdx + 1} 轮`
  }
  if (locale === 'ja') {
    if (fromEnd === 0) return '決勝'
    if (fromEnd === 1) return '準決勝'
    if (fromEnd === 2) return '準々決勝'
    return `第 ${roundIdx + 1} 回戦`
  }
  if (fromEnd === 0) return 'Final'
  if (fromEnd === 1) return 'Semifinals'
  if (fromEnd === 2) return 'Quarterfinals'
  return `Round ${roundIdx + 1}`
}

function escapeXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

function buildBracketSvg(title: string, rounds: MatchNode[][], champion: string | null): string {
  if (rounds.length === 0) return ''
  const colW = 220
  const gapX = 48
  const cardH = 58
  const baseStepY = 82
  const padX = 28
  const padTop = 68
  const padBottom = 32
  const firstCount = rounds[0].length
  const svgW = padX * 2 + rounds.length * colW + (rounds.length - 1) * gapX + (champion ? 190 : 0)
  const svgH = Math.max(260, padTop + firstCount * baseStepY + padBottom)

  const lines: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${svgW}" height="${svgH}" viewBox="0 0 ${svgW} ${svgH}">`,
    `<rect width="100%" height="100%" fill="#121214" rx="14"/>`,
    `<text x="${padX}" y="38" fill="#F5F5F7" font-family="system-ui, sans-serif" font-size="18" font-weight="700">${escapeXml(title || 'Tournament Bracket')}</text>`,
  ]

  const centers: Array<Array<{ xRight: number; xLeft: number; yMid: number }>> = []

  rounds.forEach((matches, rIdx) => {
    const x = padX + rIdx * (colW + gapX)
    const stepY = baseStepY * Math.pow(2, rIdx)
    const offsetY = padTop + (stepY - cardH) / 2
    const roundCenters: Array<{ xRight: number; xLeft: number; yMid: number }> = []

    matches.forEach((m, mIdx) => {
      const y = offsetY + mIdx * stepY
      const yMid = y + cardH / 2
      roundCenters.push({ xLeft: x, xRight: x + colW, yMid })

      const aWin = Boolean(m.winner && m.winner === m.playerA)
      const bWin = Boolean(m.winner && m.winner === m.playerB)
      const labelA = m.playerA ?? (m.isBye ? 'BYE' : 'TBD')
      const labelB = m.playerB ?? (m.isBye ? 'BYE' : 'TBD')

      lines.push(
        `<rect x="${x}" y="${y}" width="${colW}" height="${cardH}" rx="8" fill="#1B1B1F" stroke="#35353B" stroke-width="1.2"/>`,
        `<line x1="${x}" y1="${yMid}" x2="${x + colW}" y2="${yMid}" stroke="#2A2A30" stroke-width="1"/>`,
        `<text x="${x + 12}" y="${y + 19}" fill="${aWin ? '#F5326F' : '#EAEAEF'}" font-family="system-ui, sans-serif" font-size="12" font-weight="${aWin ? '700' : '500'}">${escapeXml(labelA)}</text>`,
        `<text x="${x + 12}" y="${y + 47}" fill="${bWin ? '#F5326F' : '#EAEAEF'}" font-family="system-ui, sans-serif" font-size="12" font-weight="${bWin ? '700' : '500'}">${escapeXml(labelB)}</text>`,
      )

      if (rIdx > 0) {
        const parentA = centers[rIdx - 1][mIdx * 2]
        const parentB = centers[rIdx - 1][mIdx * 2 + 1]
        const midX = x - gapX / 2
        lines.push(
          `<path d="M ${parentA.xRight} ${parentA.yMid} H ${midX} V ${parentB.yMid} H ${parentB.xRight} M ${midX} ${yMid} H ${x}" fill="none" stroke="#52525B" stroke-width="1.5"/>`,
        )
      }
    })
    centers.push(roundCenters)
  })

  if (champion && centers.length > 0) {
    const finalCenter = centers[centers.length - 1][0]
    const cx = finalCenter.xRight + 28
    const cy = finalCenter.yMid - 24
    lines.push(
      `<line x1="${finalCenter.xRight}" y1="${finalCenter.yMid}" x2="${cx}" y2="${finalCenter.yMid}" stroke="#F5326F" stroke-width="2"/>`,
      `<rect x="${cx}" y="${cy}" width="150" height="48" rx="10" fill="#26131B" stroke="#F5326F" stroke-width="1.6"/>`,
      `<text x="${cx + 12}" y="${cy + 18}" fill="#F5326F" font-family="system-ui, sans-serif" font-size="10" font-weight="700">CHAMPION</text>`,
      `<text x="${cx + 12}" y="${cy + 36}" fill="#FFFFFF" font-family="system-ui, sans-serif" font-size="13" font-weight="700">${escapeXml(champion)}</text>`,
    )
  }

  lines.push('</svg>')
  return lines.join('\n')
}

const COPY: Record<
  LocaleId,
  {
    setupTitle: string
    titleLabel: string
    titlePlaceholder: string
    modeLabel: string
    modeElim: string
    modeRR: string
    doubleLegLabel: string
    singleLeg: string
    doubleLeg: string
    participantsLabel: string
    participantsHint: string
    shuffleBtn: string
    resetBtn: string
    preset8: string
    preset12: string
    bracketTitle: string
    clickHint: string
    rrTitle: string
    standingsTitle: string
    exportTitle: string
    downloadSvg: string
    championLabel: string
    statTeams: string
    statMatches: string
    statRounds: string
    statStatus: string
    bye: string
    tbd: string
    winHome: string
    draw: string
    winAway: string
    colTeam: string
    colPlayed: string
    colW: string
    colD: string
    colL: string
    colPts: string
  }
> = {
  en: {
    setupTitle: 'Tournament Setup & Participants',
    titleLabel: 'Event Title',
    titlePlaceholder: 'Autumn Cup 2026',
    modeLabel: 'Format',
    modeElim: 'Single Elimination Bracket',
    modeRR: 'Round-Robin League',
    doubleLegLabel: 'Legs',
    singleLeg: 'Single Round-Robin',
    doubleLeg: 'Double (Home & Away)',
    participantsLabel: 'Teams / Players (one per line, order = seeding)',
    participantsHint: '2–32 entries; auto-fills BYEs',
    shuffleBtn: 'Randomize Seeds',
    resetBtn: 'Reset Results',
    preset8: '8 Teams',
    preset12: '12 Teams (with BYEs)',
    bracketTitle: 'Interactive Elimination Bracket',
    clickHint: 'Click any player inside a match to advance them to the next round.',
    rrTitle: 'Round-Robin Match Schedule',
    standingsTitle: 'Live League Standings (W=3, D=1, L=0)',
    exportTitle: 'Markdown / Text Schedule Export',
    downloadSvg: 'Download SVG',
    championLabel: 'Champion',
    statTeams: 'Participants',
    statMatches: 'Matches',
    statRounds: 'Rounds',
    statStatus: 'Progress',
    bye: 'BYE',
    tbd: 'TBD',
    winHome: 'Home Win',
    draw: 'Draw',
    winAway: 'Away Win',
    colTeam: 'Team',
    colPlayed: 'P',
    colW: 'W',
    colD: 'D',
    colL: 'L',
    colPts: 'Pts',
  },
  'zh-CN': {
    setupTitle: '赛事配置与参赛名单',
    titleLabel: '赛事名称',
    titlePlaceholder: '2026 秋季友谊杯',
    modeLabel: '赛制模式',
    modeElim: '单淘汰赛对阵树（自动轮空）',
    modeRR: '循环赛积分制（Berger 轮转）',
    doubleLegLabel: '循环轮次',
    singleLeg: '单循环',
    doubleLeg: '双循环（主客场）',
    participantsLabel: '参赛队伍 / 选手（每行一个，顺序即种子排位）',
    participantsHint: '支持 2–32 支，不足 2 的幂自动补轮空 BYE',
    shuffleBtn: '随机抽签洗牌',
    resetBtn: '重置赛果',
    preset8: '8 队示例',
    preset12: '12 队（含轮空）',
    bracketTitle: '交互式淘汰赛对阵树',
    clickHint: '点击对阵卡片中的任一方即可晋级下一轮，实时推进至冠军。',
    rrTitle: '循环赛每轮对阵表',
    standingsTitle: '实时积分榜（胜 3 分 · 平 1 分 · 负 0 分）',
    exportTitle: 'Markdown 赛程表导出',
    downloadSvg: '下载 SVG 对阵图',
    championLabel: '总冠军',
    statTeams: '参赛数',
    statMatches: '总场次',
    statRounds: '总轮次',
    statStatus: '完赛进度',
    bye: '轮空 BYE',
    tbd: '待定',
    winHome: '主胜',
    draw: '平',
    winAway: '客胜',
    colTeam: '队伍',
    colPlayed: '赛',
    colW: '胜',
    colD: '平',
    colL: '负',
    colPts: '积分',
  },
  ja: {
    setupTitle: '大会設定・参加者リスト',
    titleLabel: '大会名',
    titlePlaceholder: '2026 オータムカップ',
    modeLabel: '大会形式',
    modeElim: 'シングルエリミネーション（トーナメント）',
    modeRR: '総当たりリーグ戦（ラウンドロビン）',
    doubleLegLabel: '対戦回数',
    singleLeg: '1回戦総当たり',
    doubleLeg: '2回戦総当たり（ホーム＆アウェイ）',
    participantsLabel: 'チーム・選手名（1行につき1名、上からシード順）',
    participantsHint: '2〜32名対応（シード・不戦勝BYE自動調整）',
    shuffleBtn: 'ランダム抽選',
    resetBtn: '結果をリセット',
    preset8: '8チーム例',
    preset12: '12チーム（BYEあり）',
    bracketTitle: 'インタラクティブ・トーナメント表',
    clickHint: '対戦カード内の勝者をクリックすると次ラウンドへ自動進出します。',
    rrTitle: '総当たり対戦スケジュール',
    standingsTitle: 'リアルタイム順位表（勝3・分1・負0）',
    exportTitle: 'Markdown 対戦表エクスポート',
    downloadSvg: 'SVG を保存',
    championLabel: '優勝',
    statTeams: '参加数',
    statMatches: '総試合数',
    statRounds: 'ラウンド数',
    statStatus: '進行状況',
    bye: '不戦勝',
    tbd: '未定',
    winHome: '先手勝',
    draw: '引分',
    winAway: '後手勝',
    colTeam: 'チーム',
    colPlayed: '試',
    colW: '勝',
    colD: '分',
    colL: '負',
    colPts: '勝点',
  },
}

export function TournamentBracketTool() {
  const copy = useLocalizedCopy(COPY)
  const [title, setTitle] = useState('PaneTool Open Cup')
  const [mode, setMode] = useState<TournamentMode>('single-elim')
  const [doubleLeg, setDoubleLeg] = useState(false)
  const [rawParticipants, setRawParticipants] = useState(DEFAULT_PARTICIPANTS)
  const [elimPicks, setElimPicks] = useState<Record<string, 'A' | 'B'>>({})
  const [rrResults, setRrResults] = useState<Record<string, 'home' | 'away' | 'draw'>>({})

  const locale: LocaleId = copy === COPY['zh-CN'] ? 'zh-CN' : copy === COPY.ja ? 'ja' : 'en'

  const players = useMemo(() => {
    const seen = new Set<string>()
    const out: string[] = []
    for (const line of rawParticipants.split('\n')) {
      const name = line.trim()
      if (!name || seen.has(name)) continue
      seen.add(name)
      out.push(name)
      if (out.length >= 32) break
    }
    return out
  }, [rawParticipants])

  const elim = useMemo(
    () => buildSingleElimination(players, elimPicks),
    [players, elimPicks],
  )

  const rrRounds = useMemo(
    () => buildRoundRobin(players, doubleLeg),
    [players, doubleLeg],
  )

  const rrStandings = useMemo(() => {
    const map = new Map<string, { team: string; p: number; w: number; d: number; l: number; pts: number }>()
    for (const name of players) {
      map.set(name, { team: name, p: 0, w: 0, d: 0, l: 0, pts: 0 })
    }
    for (const round of rrRounds) {
      for (const m of round) {
        const res = rrResults[m.id]
        if (!res) continue
        const h = map.get(m.home)
        const a = map.get(m.away)
        if (!h || !a) continue
        h.p++
        a.p++
        if (res === 'home') {
          h.w++
          h.pts += 3
          a.l++
        } else if (res === 'away') {
          a.w++
          a.pts += 3
          h.l++
        } else {
          h.d++
          a.d++
          h.pts += 1
          a.pts += 1
        }
      }
    }
    return [...map.values()].sort((x, y) => y.pts - x.pts || y.w - x.w || x.team.localeCompare(y.team))
  }, [players, rrRounds, rrResults])

  const stats = useMemo(() => {
    if (mode === 'single-elim') {
      const playable = elim.rounds.flat().filter((m) => !m.isBye)
      const done = playable.filter((m) => m.winner !== null).length
      return {
        matches: Math.max(0, players.length - 1),
        rounds: elim.rounds.length,
        progress: `${done}/${playable.length || 0}`,
      }
    }
    const allMatches = rrRounds.flat()
    const done = allMatches.filter((m) => Boolean(rrResults[m.id])).length
    return {
      matches: allMatches.length,
      rounds: rrRounds.length,
      progress: `${done}/${allMatches.length}`,
    }
  }, [mode, elim.rounds, players.length, rrRounds, rrResults])

  const markdownExport = useMemo(() => {
    const lines: string[] = [`# ${title || 'Tournament'}`, '']
    if (mode === 'single-elim') {
      elim.rounds.forEach((matches, rIdx) => {
        lines.push(`## ${getRoundName(rIdx, elim.rounds.length, locale)}`)
        matches.forEach((m, i) => {
          const a = m.playerA ?? (m.isBye ? 'BYE' : 'TBD')
          const b = m.playerB ?? (m.isBye ? 'BYE' : 'TBD')
          const winStr = m.winner ? ` → **${m.winner}**` : ''
          lines.push(`- Match ${i + 1}: ${a} vs ${b}${winStr}`)
        })
        lines.push('')
      })
      if (elim.champion) lines.push(`🏆 **Champion:** ${elim.champion}`)
    } else {
      rrRounds.forEach((matches, rIdx) => {
        lines.push(`## Round ${rIdx + 1}`)
        matches.forEach((m) => {
          const res = rrResults[m.id]
          const tag = res === 'home' ? ' (1-0)' : res === 'away' ? ' (0-1)' : res === 'draw' ? ' (½-½)' : ''
          lines.push(`- ${m.home} vs ${m.away}${tag}`)
        })
        lines.push('')
      })
      lines.push('| # | Team | P | W | D | L | Pts |')
      lines.push('| - | :--- | - | - | - | - | - |')
      rrStandings.forEach((s, i) => {
        lines.push(`| ${i + 1} | ${s.team} | ${s.p} | ${s.w} | ${s.d} | ${s.l} | **${s.pts}** |`)
      })
    }
    return lines.join('\n')
  }, [title, mode, elim, locale, rrRounds, rrResults, rrStandings])

  const handleShuffle = () => {
    const arr = [...players]
    const rand = new Uint32Array(arr.length)
    crypto.getRandomValues(rand)
    for (let i = arr.length - 1; i > 0; i--) {
      const j = rand[i] % (i + 1)
      ;[arr[i], arr[j]] = [arr[j], arr[i]]
    }
    setRawParticipants(arr.join('\n'))
    setElimPicks({})
    setRrResults({})
  }

  const handlePickElim = (matchId: string, side: 'A' | 'B') => {
    setElimPicks((prev) => {
      if (prev[matchId] === side) return prev
      const next: Record<string, 'A' | 'B'> = { ...prev, [matchId]: side }
      const match = /^R(\d+)-M(\d+)$/.exec(matchId)
      if (match) {
        let r = Number(match[1]) + 1
        let idx = Math.floor(Number(match[2]) / 2)
        while (r < elim.rounds.length) {
          delete next[`R${r}-M${idx}`]
          r += 1
          idx = Math.floor(idx / 2)
        }
      }
      return next
    })
  }

  const handleDownloadSvg = () => {
    const svg = buildBracketSvg(title, elim.rounds, elim.champion)
    if (!svg) return
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' })
    const slug = title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
    downloadBlob(blob, `${slug || 'bracket'}.svg`)
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label={copy.statTeams} value={players.length} />
        <StatTile label={copy.statMatches} value={stats.matches} />
        <StatTile label={copy.statRounds} value={stats.rounds} />
        <StatTile
          label={copy.statStatus}
          value={mode === 'single-elim' && elim.champion ? `🏆 ${elim.champion}` : stats.progress}
        />
      </div>

      <ToolPanel
        title={copy.setupTitle}
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            <ToolButton size="sm" variant="secondary" onClick={handleShuffle} disabled={players.length < 2}>
              <Shuffle className="h-3.5 w-3.5" />
              {copy.shuffleBtn}
            </ToolButton>
            <ToolButton
              size="sm"
              variant="ghost"
              onClick={() => {
                setElimPicks({})
                setRrResults({})
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {copy.resetBtn}
            </ToolButton>
          </div>
        }
      >
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="space-y-3">
            <ToolField label={copy.titleLabel}>
              <ToolInput
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={copy.titlePlaceholder}
                className="w-full"
              />
            </ToolField>

            <ToolField label={copy.modeLabel}>
              <ToolSelect
                value={mode}
                onChange={(e) => setMode(e.target.value as TournamentMode)}
                className="w-full"
              >
                <option value="single-elim">{copy.modeElim}</option>
                <option value="round-robin">{copy.modeRR}</option>
              </ToolSelect>
            </ToolField>

            {mode === 'round-robin' && (
              <ToolField label={copy.doubleLegLabel}>
                <ToolSelect
                  value={doubleLeg ? 'double' : 'single'}
                  onChange={(e) => {
                    setDoubleLeg(e.target.value === 'double')
                    setRrResults({})
                  }}
                  className="w-full"
                >
                  <option value="single">{copy.singleLeg}</option>
                  <option value="double">{copy.doubleLeg}</option>
                </ToolSelect>
              </ToolField>
            )}

            <div className="flex flex-wrap gap-1.5 pt-1">
              <ToolButton
                size="sm"
                variant="ghost"
                onClick={() => {
                  setRawParticipants(DEFAULT_PARTICIPANTS)
                  setElimPicks({})
                  setRrResults({})
                }}
              >
                <Sparkles className="h-3.5 w-3.5" />
                {copy.preset8}
              </ToolButton>
              <ToolButton
                size="sm"
                variant="ghost"
                onClick={() => {
                  const list = Array.from({ length: 12 }, (_, i) => `Team ${String(i + 1).padStart(2, '0')}`)
                  setRawParticipants(list.join('\n'))
                  setElimPicks({})
                  setRrResults({})
                }}
              >
                <Users className="h-3.5 w-3.5" />
                {copy.preset12}
              </ToolButton>
            </div>
          </div>

          <div className="lg:col-span-2">
            <ToolField label={copy.participantsLabel} hint={copy.participantsHint}>
              <ToolTextarea
                rows={7}
                value={rawParticipants}
                onChange={(e) => {
                  setRawParticipants(e.target.value)
                  setElimPicks({})
                  setRrResults({})
                }}
                className="w-full pt-mono text-xs leading-relaxed"
              />
            </ToolField>
          </div>
        </div>
      </ToolPanel>

      {mode === 'single-elim' ? (
        <ToolPanel
          title={copy.bracketTitle}
          eyebrow={copy.clickHint}
          actions={
            <ToolButton
              size="sm"
              variant="primary"
              onClick={handleDownloadSvg}
              disabled={elim.rounds.length === 0}
            >
              <Download className="h-3.5 w-3.5" />
              {copy.downloadSvg}
            </ToolButton>
          }
        >
          {elim.rounds.length === 0 ? (
            <div className="py-8 text-center text-xs text-[var(--pt-ink-muted)]">
              Add at least 2 participants to generate a bracket.
            </div>
          ) : (
            <div className="overflow-x-auto pb-2">
              <div className="flex min-w-max items-stretch gap-5">
                {elim.rounds.map((matches, rIdx) => (
                  <div key={rIdx} className="flex w-52 shrink-0 flex-col">
                    <div className="mb-3 flex items-center justify-between border-b border-[var(--pt-border-subtle)] pb-1.5">
                      <span className="pt-label">{getRoundName(rIdx, elim.rounds.length, locale)}</span>
                      <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                        {matches.length}
                      </span>
                    </div>
                    <div className="flex flex-1 flex-col justify-around gap-3">
                      {matches.map((m) => {
                        const aWin = Boolean(m.winner && m.winner === m.playerA)
                        const bWin = Boolean(m.winner && m.winner === m.playerB)
                        const canClickA = Boolean(m.playerA && m.playerB)
                        const canClickB = Boolean(m.playerA && m.playerB)
                        return (
                          <div
                            key={m.id}
                            className="overflow-hidden rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]"
                          >
                            <button
                              type="button"
                              disabled={!canClickA}
                              onClick={() => handlePickElim(m.id, 'A')}
                              className={`flex w-full items-center justify-between px-3 py-2 text-left text-xs transition-colors ${
                                aWin
                                  ? 'bg-[var(--pt-accent)] font-bold text-[var(--pt-accent-ink)]'
                                  : canClickA
                                    ? 'cursor-pointer hover:bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)]'
                                    : 'text-[var(--pt-ink-muted)]'
                              }`}
                            >
                              <span className="truncate">{m.playerA ?? (m.isBye ? copy.bye : copy.tbd)}</span>
                              {aWin && <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />}
                            </button>
                            <div className="h-px bg-[var(--pt-border-subtle)]" />
                            <button
                              type="button"
                              disabled={!canClickB}
                              onClick={() => handlePickElim(m.id, 'B')}
                              className={`flex w-full items-center justify-between px-3 py-2 text-left text-xs transition-colors ${
                                bWin
                                  ? 'bg-[var(--pt-accent)] font-bold text-[var(--pt-accent-ink)]'
                                  : canClickB
                                    ? 'cursor-pointer hover:bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)]'
                                    : 'text-[var(--pt-ink-muted)]'
                              }`}
                            >
                              <span className="truncate">{m.playerB ?? (m.isBye ? copy.bye : copy.tbd)}</span>
                              {bWin && <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />}
                            </button>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                ))}

                <div className="flex w-52 shrink-0 flex-col justify-center">
                  <div className="rounded-[var(--pt-radius-card)] border-2 border-[var(--pt-accent)] bg-[var(--pt-surface-alt)] p-4 text-center">
                    <Trophy className="mx-auto mb-2 h-7 w-7 text-[var(--pt-accent)]" />
                    <div className="pt-label">{copy.championLabel}</div>
                    <div className="pt-display mt-1 text-base font-bold text-[var(--pt-ink)]">
                      {elim.champion ?? copy.tbd}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </ToolPanel>
      ) : (
        <div className="grid gap-4 lg:grid-cols-5">
          <ToolPanel title={copy.rrTitle} className="lg:col-span-3">
            <div className="max-h-[460px] space-y-4 overflow-auto pr-1">
              {rrRounds.map((matches, rIdx) => (
                <div key={rIdx} className="space-y-2">
                  <div className="pt-label">Round {rIdx + 1}</div>
                  <div className="space-y-1.5">
                    {matches.map((m) => {
                      const res = rrResults[m.id]
                      return (
                        <div
                          key={m.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs"
                        >
                          <div className="flex items-center gap-2 font-medium">
                            <span className={res === 'home' ? 'font-bold text-[var(--pt-accent)]' : ''}>
                              {m.home}
                            </span>
                            <span className="text-[var(--pt-ink-muted)]">vs</span>
                            <span className={res === 'away' ? 'font-bold text-[var(--pt-accent)]' : ''}>
                              {m.away}
                            </span>
                          </div>
                          <div className="flex items-center gap-1">
                            {(['home', 'draw', 'away'] as const).map((choice) => (
                              <ToolButton
                                key={choice}
                                size="sm"
                                variant={res === choice ? 'primary' : 'ghost'}
                                onClick={() =>
                                  setRrResults((prev) => {
                                    const next = { ...prev }
                                    if (next[m.id] === choice) delete next[m.id]
                                    else next[m.id] = choice
                                    return next
                                  })
                                }
                              >
                                {choice === 'home'
                                  ? copy.winHome
                                  : choice === 'draw'
                                    ? copy.draw
                                    : copy.winAway}
                              </ToolButton>
                            ))}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>
          </ToolPanel>

          <ToolPanel title={copy.standingsTitle} className="lg:col-span-2">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--pt-border)] text-[var(--pt-ink-muted)]">
                  <th className="py-1.5 pr-2 pt-mono">#</th>
                  <th className="py-1.5 pr-2">{copy.colTeam}</th>
                  <th className="py-1.5 px-1.5 text-right pt-mono">{copy.colPlayed}</th>
                  <th className="py-1.5 px-1.5 text-right pt-mono">{copy.colW}</th>
                  <th className="py-1.5 px-1.5 text-right pt-mono">{copy.colD}</th>
                  <th className="py-1.5 px-1.5 text-right pt-mono">{copy.colL}</th>
                  <th className="py-1.5 pl-1.5 text-right pt-mono">{copy.colPts}</th>
                </tr>
              </thead>
              <tbody>
                {rrStandings.map((s, idx) => (
                  <tr key={s.team} className="border-b border-[var(--pt-border-subtle)]">
                    <td className="py-2 pr-2 pt-mono text-[var(--pt-ink-muted)]">
                      {idx === 0 && s.pts > 0 ? <ToolBadge tone="accent">1</ToolBadge> : idx + 1}
                    </td>
                    <td className="py-2 pr-2 font-medium">{s.team}</td>
                    <td className="py-2 px-1.5 text-right pt-mono">{s.p}</td>
                    <td className="py-2 px-1.5 text-right pt-mono">{s.w}</td>
                    <td className="py-2 px-1.5 text-right pt-mono">{s.d}</td>
                    <td className="py-2 px-1.5 text-right pt-mono">{s.l}</td>
                    <td className="py-2 pl-1.5 text-right pt-mono font-bold text-[var(--pt-accent)]">
                      {s.pts}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </ToolPanel>
        </div>
      )}

      <ToolPanel
        title={copy.exportTitle}
        actions={<CopyButton value={markdownExport} />}
      >
        <CodeOutput value={markdownExport} copyable={false} className="max-h-60 overflow-auto" />
      </ToolPanel>
    </div>
  )
}
