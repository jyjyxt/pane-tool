import {
  AlertTriangle,
  Eye,
  EyeOff,
  Gift,
  Plus,
  Shuffle,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import {
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
  ToolTextarea,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

interface ExclusionPair {
  id: string
  a: string
  b: string
  bidirectional: boolean
}

interface Pairing {
  giver: string
  receiver: string
  revealCode: string
}

const DEFAULT_NAMES = ['Alice', 'Bob', 'Charlie', 'Diana', 'Ethan', 'Fiona'].join('\n')

function createMulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function shuffleItems<T>(items: T[], rng?: () => number): T[] {
  const arr = [...items]
  if (arr.length <= 1) return arr
  if (rng) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1))
      ;[arr[i], arr[j]] = [arr[j], arr[i]]
    }
    return arr
  }
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const rnd = new Uint32Array(arr.length)
    crypto.getRandomValues(rnd)
    for (let i = arr.length - 1; i > 0; i--) {
      const j = rnd[i] % (i + 1)
      ;[arr[i], arr[j]] = [arr[j], arr[i]]
    }
    return arr
  }
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

function encodeSlipToken(eventName: string, giver: string, receiver: string, budget: string): string {
  const payload = JSON.stringify({ e: eventName, g: giver, r: receiver, b: budget })
  const bytes = new TextEncoder().encode(payload)
  let bin = ''
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i])
  return `ss1-${btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`
}

function decodeSlipToken(token: string): { e: string; g: string; r: string; b: string } | null {
  const trimmed = token.trim()
  if (!trimmed.startsWith('ss1-')) return null
  try {
    const b64 = trimmed.slice(4).replace(/-/g, '+').replace(/_/g, '/')
    const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4)
    const bin = atob(padded)
    const bytes = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as Record<string, unknown>
    if (typeof parsed.g === 'string' && typeof parsed.r === 'string') {
      return {
        e: typeof parsed.e === 'string' ? parsed.e : '',
        g: parsed.g,
        r: parsed.r,
        b: typeof parsed.b === 'string' ? parsed.b : '',
      }
    }
    return null
  } catch {
    return null
  }
}

function solveSecretSanta(
  names: string[],
  exclusions: ExclusionPair[],
  singleCycleOnly: boolean,
  deterministic = false,
): { pairings: Pairing[]; error?: string } {
  if (names.length < 3) {
    return { pairings: [], error: 'Add at least 3 distinct participants.' }
  }

  const blocked = new Set<string>()
  for (const ex of exclusions) {
    if (!ex.a || !ex.b || ex.a === ex.b) continue
    blocked.add(`${ex.a}\0${ex.b}`)
    if (ex.bidirectional) blocked.add(`${ex.b}\0${ex.a}`)
  }

  const allowed = (g: string, r: string) => g !== r && !blocked.has(`${g}\0${r}`)
  const n = names.length
  const adj: number[][] = names.map((g, i) => {
    const list: number[] = []
    for (let j = 0; j < n; j++) {
      if (i !== j && allowed(g, names[j])) list.push(j)
    }
    return list
  })
  const inDeg = new Array<number>(n).fill(0)
  for (let i = 0; i < n; i++) {
    if (adj[i].length === 0) {
      return {
        pairings: [],
        error:
          'No valid matching satisfies all exclusion constraints. Try removing a rule or disabling single-cycle mode.',
      }
    }
    for (const j of adj[i]) inDeg[j]++
  }
  if (inDeg.some((d) => d === 0)) {
    return {
      pairings: [],
      error:
        'No valid matching satisfies all exclusion constraints. Try removing a rule or disabling single-cycle mode.',
    }
  }

  const rng = deterministic ? createMulberry32(0x5e5e7a17) : undefined
  const canClose = names.map((g, i) => i !== 0 && allowed(g, names[0]))

  // Randomized backtracking search (Hamiltonian cycle or general derangement)
  const MAX_RESTARTS = 200
  for (let attempt = 0; attempt < MAX_RESTARTS; attempt++) {
    if (singleCycleOnly) {
      const shuffledAdj = adj.map((list) => shuffleItems(list, rng))
      const used = new Array<boolean>(n).fill(false)
      const path = new Array<number>(n)
      used[0] = true
      path[0] = 0
      let steps = 0

      const dfs = (depth: number, curr: number): boolean => {
        if (++steps > 5000) return false
        if (depth === n) return canClose[curr]
        const neighbors = shuffledAdj[curr]
        for (let k = 0; k < neighbors.length; k++) {
          const next = neighbors[k]
          if (used[next]) continue
          used[next] = true
          path[depth] = next
          if (dfs(depth + 1, next)) return true
          used[next] = false
        }
        return false
      }

      if (dfs(1, 0)) {
        const map = new Map<string, string>()
        for (let i = 0; i < n; i++) {
          map.set(names[path[i]], names[path[(i + 1) % n]])
        }
        return {
          pairings: names.map((g) => ({ giver: g, receiver: map.get(g)!, revealCode: '' })),
        }
      }
    } else {
      const receivers = shuffleItems(names, rng)
      const used = new Array<boolean>(n).fill(false)
      const assignment = new Array<string>(n)
      let steps = 0

      const dfs = (idx: number): boolean => {
        if (++steps > 5000) return false
        if (idx === n) return true
        const g = names[idx]
        for (let j = 0; j < receivers.length; j++) {
          if (used[j]) continue
          const r = receivers[j]
          if (!allowed(g, r)) continue
          used[j] = true
          assignment[idx] = r
          if (dfs(idx + 1)) return true
          used[j] = false
        }
        return false
      }

      if (dfs(0)) {
        return {
          pairings: names.map((g, i) => ({ giver: g, receiver: assignment[i], revealCode: '' })),
        }
      }
    }
  }

  return {
    pairings: [],
    error: 'No valid matching satisfies all exclusion constraints. Try removing a rule or disabling single-cycle mode.',
  }
}

const COPY: Record<
  LocaleId,
  {
    setupTitle: string
    eventLabel: string
    budgetLabel: string
    namesLabel: string
    namesHint: string
    singleCycleLabel: string
    drawBtn: string
    sampleBtn: string
    exclusionsTitle: string
    exclusionsHint: string
    addRuleBtn: string
    mutualLabel: string
    resultsTitle: string
    resultsHint: string
    revealBtn: string
    hideBtn: string
    revealAllBtn: string
    hideAllBtn: string
    copySlipBtn: string
    decoderTitle: string
    decoderPlaceholder: string
    decoderHint: string
    statPeople: string
    statRules: string
    statStatus: string
    statCycle: string
    ready: string
    blocked: string
    cycleSingle: string
    cycleAny: string
    givesTo: string
    secretHidden: string
    slipPreview: string
  }
> = {
  en: {
    setupTitle: 'Event Setup & Participants',
    eventLabel: 'Exchange Title',
    budgetLabel: 'Gift Budget',
    namesLabel: 'Participants (one per line)',
    namesHint: '3–40 distinct names',
    singleCycleLabel: 'Force single giant gift loop (no 2-person swaps)',
    drawBtn: 'Draw New Pairing',
    sampleBtn: 'Sample List',
    exclusionsTitle: 'Exclusion Rules (Cannot Draw Each Other)',
    exclusionsHint: 'Prevent couples, teammates, or last year’s pairs from matching.',
    addRuleBtn: 'Add Rule',
    mutualLabel: 'Mutual (Both Ways)',
    resultsTitle: 'Confidential Pairing Cards',
    resultsHint: 'Click Reveal for a single participant or send them their private slip code to decode below.',
    revealBtn: 'Reveal',
    hideBtn: 'Hide',
    revealAllBtn: 'Reveal All',
    hideAllBtn: 'Hide All',
    copySlipBtn: 'Copy Slip Code',
    decoderTitle: 'Private Slip Decoder (For Participants)',
    decoderPlaceholder: 'Paste your personal ss1-... slip code here to see who you drew',
    decoderHint: 'Organizers can distribute ss1-... codes without peeking at the actual recipient.',
    statPeople: 'Participants',
    statRules: 'Exclusion Rules',
    statStatus: 'Match Status',
    statCycle: 'Derangement Mode',
    ready: 'Valid Match',
    blocked: 'Unsolvable',
    cycleSingle: 'Single Loop',
    cycleAny: 'Any Derangement',
    givesTo: 'buys a gift for',
    secretHidden: '•••••••• (Hidden)',
    slipPreview: 'Your Secret Recipient',
  },
  'zh-CN': {
    setupTitle: '活动配置与参与名单',
    eventLabel: '活动名称',
    budgetLabel: '礼物预算',
    namesLabel: '参与成员名单（每行一位）',
    namesHint: '支持 3–40 位不重复成员',
    singleCycleLabel: '强制单一大循环（禁止出现两人互相抽中对方）',
    drawBtn: '重新随机配对',
    sampleBtn: '示例名单',
    exclusionsTitle: '禁止互抽规则（伴侣 / 同组避开）',
    exclusionsHint: '可设定情侣、夫妻或去年已配对成员互相避开。',
    addRuleBtn: '添加排除规则',
    mutualLabel: '双向禁止',
    resultsTitle: '保密配对结果卡片',
    resultsHint: '组织者可直接复制每人的加密口令码发给对应成员，全程无需偷看收礼人。',
    revealBtn: '查看',
    hideBtn: '隐藏',
    revealAllBtn: '全部揭晓',
    hideAllBtn: '全部隐藏',
    copySlipBtn: '复制口令码',
    decoderTitle: '个人口令解码台（参与者自助查签）',
    decoderPlaceholder: '在此粘贴组织者发给你的 ss1-... 口令码，揭晓你的送礼对象',
    decoderHint: '组织者可直接分发 ss1-... 口令码，无需偷看收礼人。',
    statPeople: '参与人数',
    statRules: '排除规则数',
    statStatus: '配对状态',
    statCycle: '错排模式',
    ready: '配对成功',
    blocked: '无解冲突',
    cycleSingle: '单一大循环',
    cycleAny: '自由错排',
    givesTo: '的送礼对象是',
    secretHidden: '••••••••（已遮挡）',
    slipPreview: '你的秘密送礼对象',
  },
  ja: {
    setupTitle: 'イベント設定・参加者リスト',
    eventLabel: 'イベント名',
    budgetLabel: '予算目安',
    namesLabel: '参加者名（1行につき1名）',
    namesHint: '3〜40名まで対応',
    singleCycleLabel: '単一サイクルを強制（2人同士の相互交換を防止）',
    drawBtn: '新しく抽選する',
    sampleBtn: 'サンプル読込',
    exclusionsTitle: '除外ペア設定（引き当て禁止）',
    exclusionsHint: 'カップルや同チーム同士が当たらないよう制約を追加できます。',
    addRuleBtn: 'ルール追加',
    mutualLabel: '双方向で禁止',
    resultsTitle: '機密ペアリングカード',
    resultsHint: '主催者は中身を見ずに各参加者の秘密コード（ss1-...）だけコピーして配布できます。',
    revealBtn: '表示',
    hideBtn: '隠す',
    revealAllBtn: 'すべて表示',
    hideAllBtn: 'すべて隠す',
    copySlipBtn: '秘密コードコピー',
    decoderTitle: '秘密コード復号ボックス（参加者用）',
    decoderPlaceholder: '受け取った ss1-... コードをここに貼り付けて相手を確認',
    decoderHint: '主催者は相手を見ずに ss1-... コードを配布できます。',
    statPeople: '参加人数',
    statRules: '除外ルール',
    statStatus: '抽選結果',
    statCycle: '完全順列モード',
    ready: '成立',
    blocked: '条件衝突',
    cycleSingle: '単一ループ',
    cycleAny: '通常完全順列',
    givesTo: 'のプレゼント相手',
    secretHidden: '••••••••（非表示）',
    slipPreview: 'あなたのプレゼント相手',
  },
}

export function SecretSantaMatcherTool() {
  const copy = useLocalizedCopy(COPY)
  const [eventName, setEventName] = useState('Winter Gift Exchange 2026')
  const [budget, setBudget] = useState('$30 / ¥200')
  const [rawNames, setRawNames] = useState(DEFAULT_NAMES)
  const [singleCycle, setSingleCycle] = useState(true)
  const [exclusions, setExclusions] = useState<ExclusionPair[]>([
    { id: 'ex-1', a: 'Alice', b: 'Bob', bidirectional: true },
  ])
  const [ruleA, setRuleA] = useState('Alice')
  const [ruleB, setRuleB] = useState('Bob')
  const [ruleMutual, setRuleMutual] = useState(true)
  const [drawSeed, setDrawSeed] = useState(0)
  const [revealed, setRevealed] = useState<Record<string, boolean>>({})
  const [slipInput, setSlipInput] = useState('')

  useEffect(() => {
    setDrawSeed((s) => (s === 0 ? 1 : s))
  }, [])

  const names = useMemo(() => {
    const seen = new Set<string>()
    const out: string[] = []
    for (const line of rawNames.split('\n')) {
      const n = line.trim()
      if (!n || seen.has(n)) continue
      seen.add(n)
      out.push(n)
      if (out.length >= 40) break
    }
    return out
  }, [rawNames])

  const effectiveA = names.includes(ruleA) ? ruleA : (names[0] ?? '')
  const effectiveB = names.includes(ruleB) ? ruleB : (names[1] ?? names[0] ?? '')

  const solved = useMemo(() => {
    void drawSeed
    return solveSecretSanta(names, exclusions, singleCycle, drawSeed === 0)
  }, [names, exclusions, singleCycle, drawSeed])

  const result = useMemo(
    () => ({
      error: solved.error,
      pairings: solved.pairings.map((p) => ({
        ...p,
        revealCode: encodeSlipToken(eventName, p.giver, p.receiver, budget),
      })),
    }),
    [solved, eventName, budget],
  )

  const decodedSlip = useMemo(() => decodeSlipToken(slipInput), [slipInput])

  const handleAddExclusion = () => {
    if (!effectiveA || !effectiveB || effectiveA === effectiveB) return
    setExclusions((prev) => {
      const duplicate = prev.some(
        (item) =>
          (item.a === effectiveA && item.b === effectiveB && item.bidirectional === ruleMutual) ||
          (ruleMutual && item.bidirectional && item.a === effectiveB && item.b === effectiveA),
      )
      if (duplicate) return prev
      return [
        ...prev,
        {
          id: `ex-${Date.now()}-${Math.random()}`,
          a: effectiveA,
          b: effectiveB,
          bidirectional: ruleMutual,
        },
      ]
    })
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label={copy.statPeople} value={names.length} />
        <StatTile label={copy.statRules} value={exclusions.length} />
        <StatTile label={copy.statCycle} value={singleCycle ? copy.cycleSingle : copy.cycleAny} />
        <StatTile label={copy.statStatus} value={result.error ? copy.blocked : copy.ready} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ToolPanel
          title={copy.setupTitle}
          actions={
            <div className="flex items-center gap-1.5">
              <ToolButton
                size="sm"
                variant="ghost"
                onClick={() => {
                  setRawNames(DEFAULT_NAMES)
                  setExclusions([{ id: 'ex-1', a: 'Alice', b: 'Bob', bidirectional: true }])
                  setRevealed({})
                  setDrawSeed((s) => s + 1)
                }}
              >
                <Sparkles className="h-3.5 w-3.5" />
                {copy.sampleBtn}
              </ToolButton>
              <ToolButton
                size="sm"
                variant="primary"
                onClick={() => {
                  setRevealed({})
                  setDrawSeed((s) => s + 1)
                }}
              >
                <Shuffle className="h-3.5 w-3.5" />
                {copy.drawBtn}
              </ToolButton>
            </div>
          }
        >
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <ToolField label={copy.eventLabel}>
                <ToolInput value={eventName} onChange={(e) => setEventName(e.target.value)} className="w-full" />
              </ToolField>
              <ToolField label={copy.budgetLabel}>
                <ToolInput value={budget} onChange={(e) => setBudget(e.target.value)} className="w-full" />
              </ToolField>
            </div>

            <ToolField label={copy.namesLabel} hint={copy.namesHint}>
              <ToolTextarea
                rows={6}
                value={rawNames}
                onChange={(e) => {
                  setRawNames(e.target.value)
                  setRevealed({})
                }}
                className="w-full pt-mono text-xs leading-relaxed"
              />
            </ToolField>

            <ToolToggle checked={singleCycle} onChange={setSingleCycle} label={copy.singleCycleLabel} />
          </div>
        </ToolPanel>

        <ToolPanel title={copy.exclusionsTitle} eyebrow={copy.exclusionsHint}>
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <ToolSelect
                value={effectiveA}
                onChange={(e) => setRuleA(e.target.value)}
                className="flex-1 text-xs"
              >
                {names.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </ToolSelect>
              <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">{ruleMutual ? '↮' : '↛'}</span>
              <ToolSelect
                value={effectiveB}
                onChange={(e) => setRuleB(e.target.value)}
                className="flex-1 text-xs"
              >
                {names.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </ToolSelect>
              <ToolButton size="sm" variant="secondary" onClick={handleAddExclusion} disabled={names.length < 2}>
                <Plus className="h-3.5 w-3.5" />
                {copy.addRuleBtn}
              </ToolButton>
            </div>

            <ToolToggle checked={ruleMutual} onChange={setRuleMutual} label={copy.mutualLabel} />

            <div className="max-h-44 space-y-1.5 overflow-auto pt-1">
              {exclusions.map((ex) => (
                <div
                  key={ex.id}
                  className="flex items-center justify-between rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-1.5 text-xs"
                >
                  <span>
                    <strong>{ex.a}</strong>{' '}
                    <span className="text-[var(--pt-danger)]">{ex.bidirectional ? '↮' : '↛'}</span>{' '}
                    <strong>{ex.b}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => setExclusions((prev) => prev.filter((item) => item.id !== ex.id))}
                    className="cursor-pointer text-[var(--pt-ink-muted)] hover:text-[var(--pt-danger)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </ToolPanel>
      </div>

      <ToolPanel
        title={copy.resultsTitle}
        eyebrow={copy.resultsHint}
        actions={
          result.pairings.length > 0 ? (
            <div className="flex items-center gap-1.5">
              <ToolButton
                size="sm"
                variant="ghost"
                onClick={() => {
                  const all: Record<string, boolean> = {}
                  for (const p of result.pairings) all[p.giver] = true
                  setRevealed(all)
                }}
              >
                <Eye className="h-3.5 w-3.5" />
                {copy.revealAllBtn}
              </ToolButton>
              <ToolButton size="sm" variant="ghost" onClick={() => setRevealed({})}>
                <EyeOff className="h-3.5 w-3.5" />
                {copy.hideAllBtn}
              </ToolButton>
            </div>
          ) : undefined
        }
      >
        {result.error ? (
          <div className="flex items-center gap-2 rounded-[var(--pt-radius-input)] border border-[var(--pt-danger)] bg-[var(--pt-surface-alt)] p-3 text-xs text-[var(--pt-danger)]">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{result.error}</span>
          </div>
        ) : (
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {result.pairings.map((p) => {
              const isOpen = Boolean(revealed[p.giver])
              return (
                <div
                  key={p.giver}
                  className="flex flex-col justify-between gap-2.5 rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-sm font-bold text-[var(--pt-ink)]">
                        <Gift className="h-4 w-4 text-[var(--pt-accent)]" />
                        {p.giver}
                      </span>
                      <ToolButton
                        size="sm"
                        variant={isOpen ? 'secondary' : 'ghost'}
                        onClick={() =>
                          setRevealed((prev) => ({ ...prev, [p.giver]: !prev[p.giver] }))
                        }
                      >
                        {isOpen ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                        {isOpen ? copy.hideBtn : copy.revealBtn}
                      </ToolButton>
                    </div>
                    <div className="mt-2 text-xs text-[var(--pt-ink-muted)]">{copy.givesTo}:</div>
                    <div
                      className={`mt-1 pt-mono text-sm font-bold ${
                        isOpen ? 'text-[var(--pt-accent)]' : 'text-[var(--pt-ink-muted)]'
                      }`}
                    >
                      {isOpen ? p.receiver : copy.secretHidden}
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-1.5 border-t border-[var(--pt-border-subtle)] pt-2">
                    <span className="truncate pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                      {p.revealCode.slice(0, 22)}...
                    </span>
                    <CopyButton value={p.revealCode} label={copy.copySlipBtn} />
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </ToolPanel>

      <ToolPanel title={copy.decoderTitle} eyebrow={copy.decoderHint}>
        <div className="grid gap-3 md:grid-cols-2">
          <ToolInput
            value={slipInput}
            onChange={(e) => setSlipInput(e.target.value)}
            placeholder={copy.decoderPlaceholder}
            className="w-full pt-mono text-xs"
          />
          <div className="flex items-center justify-between rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3.5 py-2 text-xs">
            {decodedSlip ? (
              <div className="flex flex-wrap items-center gap-2">
                <ToolBadge tone="accent">{decodedSlip.e || 'Secret Santa'}</ToolBadge>
                <span>
                  <strong>{decodedSlip.g}</strong> →{' '}
                  <strong className="text-sm text-[var(--pt-accent)]">{decodedSlip.r}</strong>
                </span>
                {decodedSlip.b && (
                  <span className="text-[var(--pt-ink-muted)]">({decodedSlip.b})</span>
                )}
              </div>
            ) : (
              <span className="text-[var(--pt-ink-muted)]">{copy.slipPreview}</span>
            )}
          </div>
        </div>
      </ToolPanel>
    </div>
  )
}
