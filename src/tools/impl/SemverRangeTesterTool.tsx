import {
  ArrowUpRight,
  CheckCircle2,
  GitCompare,
  Sparkles,
  XCircle,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  CopyButton,
  StatTile,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolTextarea,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

interface SemVer {
  raw: string
  major: number
  minor: number
  patch: number
  prerelease: Array<string | number>
  build: string[]
}

const PRE_ID_SRC = '(?:0|[1-9]\\d*|\\d*[A-Za-z-][0-9A-Za-z-]*)'
const PRE_RE = new RegExp(`^${PRE_ID_SRC}(?:\\.${PRE_ID_SRC})*$`)
const BUILD_RE = /^[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*$/
const NUMERIC_ID_RE = /^(?:0|[1-9]\d*)$/
const SEMVER_RE = new RegExp(
  `^v?(0|[1-9]\\d*)\\.(0|[1-9]\\d*)\\.(0|[1-9]\\d*)(?:-(${PRE_ID_SRC}(?:\\.${PRE_ID_SRC})*))?(?:\\+([0-9A-Za-z-]+(?:\\.[0-9A-Za-z-]+)*))?$`,
)

function parseSemVer(input: string): SemVer | null {
  const trimmed = input.trim()
  const m = trimmed.match(SEMVER_RE)
  if (!m) return null
  const prerelease = m[4]
    ? m[4].split('.').map((p) => (/^\d+$/.test(p) ? Number(p) : p))
    : []
  const build = m[5] ? m[5].split('.') : []
  return {
    raw: trimmed,
    major: Number(m[1]),
    minor: Number(m[2]),
    patch: Number(m[3]),
    prerelease,
    build,
  }
}

function formatSemVer(v: SemVer): string {
  const pre = v.prerelease.length > 0 ? `-${v.prerelease.join('.')}` : ''
  const bld = v.build.length > 0 ? `+${v.build.join('.')}` : ''
  return `${v.major}.${v.minor}.${v.patch}${pre}${bld}`
}

function compareSemVer(a: SemVer, b: SemVer): number {
  if (a.major !== b.major) return a.major - b.major
  if (a.minor !== b.minor) return a.minor - b.minor
  if (a.patch !== b.patch) return a.patch - b.patch

  const aPre = a.prerelease
  const bPre = b.prerelease
  if (aPre.length === 0 && bPre.length === 0) return 0
  if (aPre.length === 0) return 1
  if (bPre.length === 0) return -1

  const len = Math.max(aPre.length, bPre.length)
  for (let i = 0; i < len; i++) {
    if (i >= aPre.length) return -1
    if (i >= bPre.length) return 1
    const ai = aPre[i]
    const bi = bPre[i]
    if (ai === bi) continue
    if (typeof ai === 'number' && typeof bi === 'number') return ai - bi
    if (typeof ai === 'number') return -1
    if (typeof bi === 'number') return 1
    return ai < bi ? -1 : 1
  }
  return 0
}

type Op = '=' | '>' | '>=' | '<' | '<='

interface Comparator {
  op: Op
  ver: SemVer
  syntheticPre?: boolean
}

function makeVer(major: number, minor: number, patch: number, prerelease: Array<string | number> = []): SemVer {
  return { raw: `${major}.${minor}.${patch}`, major, minor, patch, prerelease, build: [] }
}

function isWild(s: string): boolean {
  return s === '*' || s === 'x' || s === 'X'
}

function parsePartial(token: string): {
  major?: number
  minor?: number
  patch?: number
  prerelease: Array<string | number>
} | null {
  const cleaned = token.trim().replace(/^v/, '')
  if (!cleaned) return null
  const plusIdx = cleaned.indexOf('+')
  const mainAndPre = plusIdx >= 0 ? cleaned.slice(0, plusIdx) : cleaned
  if (plusIdx >= 0) {
    const buildStr = cleaned.slice(plusIdx + 1)
    if (!BUILD_RE.test(buildStr)) return null
  }
  const dashIdx = mainAndPre.indexOf('-')
  const core = dashIdx >= 0 ? mainAndPre.slice(0, dashIdx) : mainAndPre
  const preStr = dashIdx >= 0 ? mainAndPre.slice(dashIdx + 1) : ''
  if (dashIdx >= 0 && !PRE_RE.test(preStr)) return null
  if (!core) return null
  const parts = core.split('.')
  if (parts.length === 0 || parts.length > 3) return null

  const parsePart = (p: string): number | undefined | null => {
    if (!p) return null
    if (isWild(p)) return undefined
    if (NUMERIC_ID_RE.test(p)) return Number(p)
    return null
  }

  const major = parsePart(parts[0])
  const minor = parts.length >= 2 ? parsePart(parts[1]) : undefined
  const patch = parts.length >= 3 ? parsePart(parts[2]) : undefined
  if (major === null || minor === null || patch === null) return null
  if (major === undefined && (minor !== undefined || patch !== undefined)) return null
  if (minor === undefined && patch !== undefined) return null

  const prerelease = preStr
    ? preStr.split('.').map((p) => (NUMERIC_ID_RE.test(p) ? Number(p) : p))
    : []
  if (prerelease.length > 0 && (major === undefined || minor === undefined || patch === undefined)) {
    return null
  }
  return { major, minor, patch, prerelease }
}

function expandBarePartial(p: {
  major?: number
  minor?: number
  patch?: number
  prerelease: Array<string | number>
}): Comparator[] {
  if (p.major === undefined) return [{ op: '>=', ver: makeVer(0, 0, 0) }]
  if (p.minor === undefined) {
    return [
      { op: '>=', ver: makeVer(p.major, 0, 0) },
      { op: '<', ver: makeVer(p.major + 1, 0, 0, [0]), syntheticPre: true },
    ]
  }
  if (p.patch === undefined) {
    return [
      { op: '>=', ver: makeVer(p.major, p.minor, 0) },
      { op: '<', ver: makeVer(p.major, p.minor + 1, 0, [0]), syntheticPre: true },
    ]
  }
  return [{ op: '=', ver: makeVer(p.major, p.minor, p.patch, p.prerelease) }]
}

function expandTokenToComparators(rawToken: string): Comparator[] | null {
  const token = rawToken.trim()
  if (!token || token === '*' || token === 'x' || token === 'X') {
    return [{ op: '>=', ver: makeVer(0, 0, 0) }]
  }

  // Caret ^
  if (token.startsWith('^')) {
    const p = parsePartial(token.slice(1))
    if (!p || p.major === undefined) return null
    const lower = makeVer(p.major, p.minor ?? 0, p.patch ?? 0, p.prerelease)
    let upper: SemVer
    if (p.major > 0) {
      upper = makeVer(p.major + 1, 0, 0, [0])
    } else if (p.minor !== undefined && p.minor > 0) {
      upper = makeVer(0, p.minor + 1, 0, [0])
    } else if (p.minor === undefined) {
      upper = makeVer(1, 0, 0, [0])
    } else if (p.patch === undefined) {
      upper = makeVer(0, 1, 0, [0])
    } else {
      upper = makeVer(0, 0, p.patch + 1, [0])
    }
    return [
      { op: '>=', ver: lower },
      { op: '<', ver: upper, syntheticPre: true },
    ]
  }

  // Tilde ~
  if (token.startsWith('~')) {
    const p = parsePartial(token.slice(1))
    if (!p || p.major === undefined) return null
    const lower = makeVer(p.major, p.minor ?? 0, p.patch ?? 0, p.prerelease)
    const upper =
      p.minor === undefined
        ? makeVer(p.major + 1, 0, 0, [0])
        : makeVer(p.major, p.minor + 1, 0, [0])
    return [
      { op: '>=', ver: lower },
      { op: '<', ver: upper, syntheticPre: true },
    ]
  }

  // Explicit operator >=, <=, >, <, =
  const opMatch = token.match(/^(>=|<=|>|<|=)(.+)$/)
  if (opMatch) {
    const op = opMatch[1] as Op
    const p = parsePartial(opMatch[2])
    if (!p) return null
    if (op === '=') {
      return expandBarePartial(p)
    }
    if (p.major === undefined) return null
    if (op === '>') {
      if (p.minor === undefined) {
        return [{ op: '>=', ver: makeVer(p.major + 1, 0, 0, [0]), syntheticPre: true }]
      }
      if (p.patch === undefined) {
        return [{ op: '>=', ver: makeVer(p.major, p.minor + 1, 0, [0]), syntheticPre: true }]
      }
    }
    if (op === '<=') {
      if (p.minor === undefined) {
        return [{ op: '<', ver: makeVer(p.major + 1, 0, 0, [0]), syntheticPre: true }]
      }
      if (p.patch === undefined) {
        return [{ op: '<', ver: makeVer(p.major, p.minor + 1, 0, [0]), syntheticPre: true }]
      }
    }
    if (op === '<') {
      if (p.minor === undefined) {
        return [{ op: '<', ver: makeVer(p.major, 0, 0, [0]), syntheticPre: true }]
      }
      if (p.patch === undefined) {
        return [{ op: '<', ver: makeVer(p.major, p.minor, 0, [0]), syntheticPre: true }]
      }
    }
    return [{ op, ver: makeVer(p.major, p.minor ?? 0, p.patch ?? 0, p.prerelease) }]
  }

  // Bare / X-range e.g. 1.2.x, 1.x, 1.2.3
  const p = parsePartial(token)
  if (!p) return null
  return expandBarePartial(p)
}

function parseRange(rangeStr: string): { ok: true; sets: Comparator[][] } | { ok: false; error: string } {
  const trimmed = rangeStr.trim()
  if (!trimmed) return { ok: false, error: 'Empty range expression' }
  const orClauses = trimmed.split('||')
  const sets: Comparator[][] = []

  for (const clause of orClauses) {
    const c = clause.trim()
    if (!c) return { ok: false, error: 'Empty || clause' }

    // Hyphen range: A - B
    const hyphen = c.match(/^([^\s]+)\s+-\s+([^\s]+)$/)
    if (hyphen) {
      const lo = expandTokenToComparators(`>=${hyphen[1]}`)
      const hi = expandTokenToComparators(`<=${hyphen[2]}`)
      if (!lo || !hi) return { ok: false, error: `Invalid hyphen range: "${c}"` }
      sets.push([...lo, ...hi])
      continue
    }

    // Normalize whitespace between operator and version (e.g. ">= 1.2.0" -> ">=1.2.0")
    const normalized = c.replace(/(>=|<=|>|<|=|\^|~)\s+/g, '$1')
    const tokens = normalized.split(/\s+/).filter(Boolean)
    const comps: Comparator[] = []
    for (const tok of tokens) {
      const expanded = expandTokenToComparators(tok)
      if (!expanded) return { ok: false, error: `Invalid comparator: "${tok}"` }
      comps.push(...expanded)
    }
    sets.push(comps)
  }

  return { ok: true, sets }
}

function testComparator(v: SemVer, c: Comparator): boolean {
  const cmp = compareSemVer(v, c.ver)
  switch (c.op) {
    case '=':
      return cmp === 0
    case '>':
      return cmp > 0
    case '>=':
      return cmp >= 0
    case '<':
      return cmp < 0
    case '<=':
      return cmp <= 0
  }
}

function satisfiesSet(v: SemVer, comps: Comparator[], includePrerelease: boolean): boolean {
  for (const c of comps) {
    if (!testComparator(v, c)) return false
  }
  if (v.prerelease.length > 0 && !includePrerelease) {
    // npm SemVer rule: prerelease matches only if a comparator in the set has an explicit prerelease on the same [major, minor, patch]
    const allowedTuple = comps.some(
      (c) =>
        !c.syntheticPre &&
        c.ver.prerelease.length > 0 &&
        c.ver.major === v.major &&
        c.ver.minor === v.minor &&
        c.ver.patch === v.patch,
    )
    if (!allowedTuple) return false
  }
  return true
}

function satisfiesRange(v: SemVer, sets: Comparator[][], includePrerelease: boolean): boolean {
  return sets.some((s) => satisfiesSet(v, s, includePrerelease))
}

const SAMPLE_RANGE = '^1.2.3'
const SAMPLE_BUMP_BASE = '1.4.2'
const SAMPLE_VER_A = '2.0.0-alpha.2'
const SAMPLE_VER_B = '2.0.0-alpha.10'

const DEFAULT_VERSIONS = [
  '0.9.5',
  '1.0.0',
  '1.2.0',
  '1.2.3-alpha.1',
  '1.2.3',
  '1.2.9',
  '1.4.0-rc.1',
  '1.4.2',
  '1.9.0',
  '2.0.0-beta.1',
  '2.0.0',
  '2.1.4',
  '3.0.0',
].join('\n')

const RANGE_PRESETS = [
  { label: 'Caret ^1.2.3', range: '^1.2.3' },
  { label: 'Tilde ~1.2.3', range: '~1.2.3' },
  { label: 'Zero-Major ^0.2.3', range: '^0.2.3' },
  { label: 'Compound OR', range: '>=1.2.0 <1.9.0 || ^2.1.0' },
  { label: 'Hyphen 1.0.0 - 2.0.0', range: '1.0.0 - 2.0.0' },
  { label: 'X-Range 1.2.x', range: '1.2.x' },
]

const COPY: Record<
  LocaleId,
  {
    rangeEyebrow: string
    rangeTitle: string
    rangeLabel: string
    versionsLabel: string
    includePre: string
    expandedLabel: string
    statMatched: string
    statMax: string
    statMin: string
    statInvalid: string
    resultsEyebrow: string
    resultsTitle: string
    copyMatched: string
    badgeMatch: string
    badgeNoMatch: string
    badgeInvalid: string
    bumpEyebrow: string
    bumpTitle: string
    baseVerLabel: string
    compareEyebrow: string
    compareTitle: string
    verALabel: string
    verBLabel: string
    cmpGt: string
    cmpLt: string
    cmpEq: string
    cmpErr: string
    sortDescBtn: string
    sampleBtn: string
  }
> = {
  en: {
    rangeEyebrow: 'SemVer 2.0.0 & npm Range Engine',
    rangeTitle: 'Test Version Ranges Against Release Lists',
    rangeLabel: 'SemVer Range Expression (supports ^, ~, >=, <, ||, -, x)',
    versionsLabel: 'Candidate Versions (1 per line)',
    includePre: 'Include pre-release tags (-alpha, -beta, -rc) across tuples',
    expandedLabel: 'Normalized Comparator Sets',
    statMatched: 'Matching',
    statMax: 'Max Satisfying',
    statMin: 'Min Satisfying',
    statInvalid: 'Invalid Lines',
    resultsEyebrow: 'Evaluation Matrix',
    resultsTitle: 'Version Match Breakdown',
    copyMatched: 'Copy Matched List',
    badgeMatch: 'MATCH',
    badgeNoMatch: 'EXCLUDED',
    badgeInvalid: 'INVALID',
    bumpEyebrow: 'Release Calculator',
    bumpTitle: 'Next SemVer Bump Generator',
    baseVerLabel: 'Current Package Version',
    compareEyebrow: 'Precedence Comparator',
    compareTitle: 'Compare Two Versions (A vs B)',
    verALabel: 'Version A',
    verBLabel: 'Version B',
    cmpGt: 'A is newer than B (A > B)',
    cmpLt: 'A is older than B (A < B)',
    cmpEq: 'Precedence equal (A = B; build metadata ignored per SemVer 2.0.0)',
    cmpErr: 'Enter valid SemVer strings (e.g. 1.2.3-rc.1).',
    sortDescBtn: 'Sort Versions Descending',
    sampleBtn: 'Sample',
  },
  'zh-CN': {
    rangeEyebrow: 'SemVer 2.0.0 与 npm 范围解析引擎',
    rangeTitle: '批量测试语义化版本号范围匹配',
    rangeLabel: 'SemVer 范围表达式（支持 ^、~、>=、<、||、连字符与 x 通配）',
    versionsLabel: '待测版本号列表（每行 1 个）',
    includePre: '跨主次版本包含预发布标签（-alpha / -beta / -rc）',
    expandedLabel: '等价展开的比较器区间',
    statMatched: '命中版本数',
    statMax: '最高满足版本',
    statMin: '最低满足版本',
    statInvalid: '非法版本行',
    resultsEyebrow: '逐行评估矩阵',
    resultsTitle: '版本号命中明细',
    copyMatched: '复制命中版本列表',
    badgeMatch: '匹配',
    badgeNoMatch: '不匹配',
    badgeInvalid: '格式错误',
    bumpEyebrow: '发版递增计算器',
    bumpTitle: '下一版本 SemVer Bump 预览',
    baseVerLabel: '当前版本号',
    compareEyebrow: '优先级对比器',
    compareTitle: '双版本严格大小比较（A vs B）',
    verALabel: '版本 A',
    verBLabel: '版本 B',
    cmpGt: 'A 高于 B（A > B）',
    cmpLt: 'A 低于 B（A < B）',
    cmpEq: '版本优先级相等（A = B；按 SemVer 2.0.0 规范忽略 +build 元数据）',
    cmpErr: '请输入合法的 SemVer 版本号（如 1.2.3-rc.1）。',
    sortDescBtn: '按版本降序重排',
    sampleBtn: '示例',
  },
  ja: {
    rangeEyebrow: 'SemVer 2.0.0 ＆ npm 範囲エンジン',
    rangeTitle: 'セマンティックバージョン範囲マッチャー',
    rangeLabel: 'SemVer 範囲式（^, ~, >=, <, ||, ハイフン, x に対応）',
    versionsLabel: '候補バージョン一覧（1行に1つ）',
    includePre: 'プレリリース版（-alpha, -beta, -rc）も範囲に含める',
    expandedLabel: '展開された比較条件セット',
    statMatched: '一致件数',
    statMax: '最大一致バージョン',
    statMin: '最小一致バージョン',
    statInvalid: '無効な行',
    resultsEyebrow: '評価マトリクス',
    resultsTitle: 'バージョン判定結果',
    copyMatched: '一致一覧をコピー',
    badgeMatch: '一致',
    badgeNoMatch: '対象外',
    badgeInvalid: '形式エラー',
    bumpEyebrow: 'リリース計算機',
    bumpTitle: '次期バージョン Bump ジェネレーター',
    baseVerLabel: '現在のバージョン',
    compareEyebrow: '優先順位比較',
    compareTitle: '2つのバージョンを比較（A vs B）',
    verALabel: 'バージョン A',
    verBLabel: 'バージョン B',
    cmpGt: 'A は B より新しい（A > B）',
    cmpLt: 'A は B より古い（A < B）',
    cmpEq: '優先順位は同一（A = B・+build メタデータは無視）',
    cmpErr: '有効な SemVer 文字列を入力してください（例: 1.2.3-rc.1）。',
    sortDescBtn: 'バージョン降順で並べ替え',
    sampleBtn: 'サンプル',
  },
}

export function SemverRangeTesterTool() {
  const copy = useLocalizedCopy(COPY)
  const [rangeInput, setRangeInput] = useState('')
  const [versionsText, setVersionsText] = useState('')
  const [includePre, setIncludePre] = useState(false)
  const [bumpBase, setBumpBase] = useState('')
  const [verA, setVerA] = useState('')
  const [verB, setVerB] = useState('')

  const isRangeEmpty = !rangeInput.trim()
  const parsedRange = useMemo(
    () => (isRangeEmpty ? ({ ok: false as const, error: '' }) : parseRange(rangeInput)),
    [rangeInput, isRangeEmpty],
  )

  const evaluated = useMemo(() => {
    const lines = versionsText
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean)

    return lines.map((line) => {
      const parsed = parseSemVer(line)
      if (!parsed) {
        return { line, parsed: null, matched: false }
      }
      const matched =
        parsedRange.ok && satisfiesRange(parsed, parsedRange.sets, includePre)
      return { line, parsed, matched }
    })
  }, [versionsText, parsedRange, includePre])

  const matchedVersions = useMemo(() => {
    return evaluated
      .filter((e) => e.matched && e.parsed)
      .map((e) => e.parsed!)
      .sort(compareSemVer)
  }, [evaluated])

  const invalidCount = useMemo(
    () => evaluated.filter((e) => !e.parsed).length,
    [evaluated],
  )

  const expandedText = useMemo(() => {
    if (isRangeEmpty) return '—'
    if (!parsedRange.ok) return parsedRange.error
    return parsedRange.sets
      .map((set) => set.map((c) => `${c.op}${formatSemVer(c.ver)}`).join(' '))
      .join('  ||  ')
  }, [parsedRange, isRangeEmpty])

  const bumps = useMemo(() => {
    const v = parseSemVer(bumpBase)
    if (!v) return []
    const isPre = v.prerelease.length > 0
    return [
      { label: 'patch', next: isPre ? `${v.major}.${v.minor}.${v.patch}` : `${v.major}.${v.minor}.${v.patch + 1}` },
      { label: 'minor', next: `${v.major}.${v.minor + 1}.0` },
      { label: 'major', next: `${v.major + 1}.0.0` },
      { label: 'prepatch', next: `${v.major}.${v.minor}.${v.patch + 1}-alpha.0` },
      { label: 'preminor', next: `${v.major}.${v.minor + 1}.0-beta.0` },
      { label: 'premajor', next: `${v.major + 1}.0.0-rc.0` },
    ]
  }, [bumpBase])

  const comparison = useMemo(() => {
    const aTrim = verA.trim()
    const bTrim = verB.trim()
    if (!aTrim && !bTrim) return { ok: false as const, empty: true as const }
    const a = aTrim ? parseSemVer(aTrim) : null
    const b = bTrim ? parseSemVer(bTrim) : null
    if (!aTrim || !bTrim) {
      const hasInvalid = (aTrim && !a) || (bTrim && !b)
      return { ok: false as const, empty: !hasInvalid }
    }
    if (!a || !b) return { ok: false as const, empty: false as const }
    return { ok: true as const, empty: false as const, cmp: compareSemVer(a, b) }
  }, [verA, verB])

  const handleSortDesc = () => {
    const lines = versionsText
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean)
    const valid = lines
      .map((l) => ({ l, v: parseSemVer(l) }))
      .sort((a, b) => {
        if (a.v && b.v) return compareSemVer(b.v, a.v)
        if (a.v) return -1
        if (b.v) return 1
        return a.l.localeCompare(b.l)
      })
      .map((x) => x.l)
    setVersionsText(valid.join('\n'))
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile
          label={copy.statMatched}
          value={`${matchedVersions.length} / ${evaluated.length}`}
        />
        <StatTile
          label={copy.statMax}
          value={
            matchedVersions.length > 0
              ? formatSemVer(matchedVersions[matchedVersions.length - 1])
              : '—'
          }
        />
        <StatTile
          label={copy.statMin}
          value={matchedVersions.length > 0 ? formatSemVer(matchedVersions[0]) : '—'}
        />
        <StatTile label={copy.statInvalid} value={invalidCount} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <ToolPanel
          eyebrow={copy.rangeEyebrow}
          title={copy.rangeTitle}
          className="lg:col-span-6"
          actions={
            <ToolButton
              size="sm"
              variant="ghost"
              onClick={() => {
                setRangeInput(SAMPLE_RANGE)
                setVersionsText(DEFAULT_VERSIONS)
              }}
            >
              {copy.sampleBtn}
            </ToolButton>
          }
        >
          <div className="space-y-3.5">
            <div className="flex flex-wrap gap-1.5">
              {RANGE_PRESETS.map((p) => (
                <ToolButton
                  key={p.range}
                  size="sm"
                  variant={rangeInput === p.range ? 'primary' : 'ghost'}
                  onClick={() => setRangeInput(p.range)}
                >
                  <Sparkles className="h-3 w-3" />
                  <span>{p.label}</span>
                </ToolButton>
              ))}
            </div>

            <ToolField label={copy.rangeLabel}>
              <ToolInput
                value={rangeInput}
                onChange={(e) => setRangeInput(e.target.value)}
                className="pt-mono text-sm font-semibold"
                placeholder={SAMPLE_RANGE}
              />
            </ToolField>

            <div className="rounded-lg border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-2 text-xs">
              <div className="pt-label mb-0.5">{copy.expandedLabel}</div>
              <div
                className={`pt-mono font-semibold ${
                  isRangeEmpty
                    ? 'text-[var(--pt-ink-muted)]'
                    : parsedRange.ok
                      ? 'text-[var(--pt-ink)]'
                      : 'text-[var(--pt-danger)]'
                }`}
              >
                {expandedText}
              </div>
            </div>

            <ToolToggle
              checked={includePre}
              onChange={setIncludePre}
              label={copy.includePre}
            />

            <ToolField
              label={copy.versionsLabel}
              actions={
                <ToolButton size="sm" variant="ghost" onClick={handleSortDesc}>
                  {copy.sortDescBtn}
                </ToolButton>
              }
            >
              <ToolTextarea
                rows={8}
                value={versionsText}
                onChange={(e) => setVersionsText(e.target.value)}
                placeholder={DEFAULT_VERSIONS}
                className="pt-mono text-xs"
              />
            </ToolField>
          </div>
        </ToolPanel>

        <ToolPanel
          eyebrow={copy.resultsEyebrow}
          title={copy.resultsTitle}
          className="lg:col-span-6"
          actions={
            <CopyButton
              value={matchedVersions.map(formatSemVer).join('\n')}
              label={copy.copyMatched}
            />
          }
        >
          <div className="max-h-[420px] space-y-1.5 overflow-auto pr-1">
            {evaluated.map((item, idx) => (
              <div
                key={`${item.line}-${idx}`}
                className="flex items-center justify-between gap-2 rounded-lg border border-[var(--pt-border)] px-3 py-2 text-xs"
                style={{
                  background: item.matched
                    ? 'var(--pt-surface-elevated)'
                    : 'var(--pt-surface-alt)',
                }}
              >
                <div className="flex items-center gap-2">
                  {item.matched ? (
                    <CheckCircle2 className="h-4 w-4 text-[var(--pt-success)]" />
                  ) : (
                    <XCircle className="h-4 w-4 text-[var(--pt-ink-muted)]" />
                  )}
                  <span className="pt-mono font-semibold text-[var(--pt-ink)]">
                    {item.line}
                  </span>
                </div>
                <ToolBadge
                  tone={
                    !item.parsed
                      ? 'danger'
                      : item.matched
                        ? 'success'
                        : 'neutral'
                  }
                >
                  {!item.parsed
                    ? copy.badgeInvalid
                    : item.matched
                      ? copy.badgeMatch
                      : copy.badgeNoMatch}
                </ToolBadge>
              </div>
            ))}
          </div>
        </ToolPanel>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <ToolPanel
          eyebrow={copy.bumpEyebrow}
          title={copy.bumpTitle}
          className="lg:col-span-6"
          actions={
            <ToolButton size="sm" variant="ghost" onClick={() => setBumpBase(SAMPLE_BUMP_BASE)}>
              {copy.sampleBtn}
            </ToolButton>
          }
        >
          <ToolField label={copy.baseVerLabel}>
            <ToolInput
              value={bumpBase}
              onChange={(e) => setBumpBase(e.target.value)}
              placeholder={SAMPLE_BUMP_BASE}
              className="pt-mono text-sm"
            />
          </ToolField>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {bumps.map((b) => (
              <div
                key={b.label}
                className="flex items-center justify-between gap-2 rounded-lg border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-2.5 py-2"
              >
                <div>
                  <div className="pt-label text-[0.75rem]">{b.label}</div>
                  <div className="pt-mono text-xs font-bold text-[var(--pt-ink)]">
                    {b.next}
                  </div>
                </div>
                <CopyButton value={b.next} label="" />
              </div>
            ))}
          </div>
        </ToolPanel>

        <ToolPanel
          eyebrow={copy.compareEyebrow}
          title={copy.compareTitle}
          className="lg:col-span-6"
          actions={
            <ToolButton
              size="sm"
              variant="ghost"
              onClick={() => {
                setVerA(SAMPLE_VER_A)
                setVerB(SAMPLE_VER_B)
              }}
            >
              {copy.sampleBtn}
            </ToolButton>
          }
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <ToolField label={copy.verALabel}>
              <ToolInput
                value={verA}
                onChange={(e) => setVerA(e.target.value)}
                placeholder={SAMPLE_VER_A}
                className="pt-mono text-sm"
              />
            </ToolField>
            <ToolField label={copy.verBLabel}>
              <ToolInput
                value={verB}
                onChange={(e) => setVerB(e.target.value)}
                placeholder={SAMPLE_VER_B}
                className="pt-mono text-sm"
              />
            </ToolField>
          </div>
          {!comparison.empty && (
            <div className="mt-3 flex items-center gap-2 rounded-lg border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] px-3 py-3 text-xs font-semibold text-[var(--pt-ink)]">
              {comparison.ok ? (
                <>
                  <GitCompare className="h-4 w-4 shrink-0 text-[var(--pt-accent)]" />
                  <span>
                    {comparison.cmp > 0
                      ? copy.cmpGt
                      : comparison.cmp < 0
                        ? copy.cmpLt
                        : copy.cmpEq}
                  </span>
                </>
              ) : (
                <>
                  <ArrowUpRight className="h-4 w-4 shrink-0 text-[var(--pt-danger)]" />
                  <span className="text-[var(--pt-danger)]">{copy.cmpErr}</span>
                </>
              )}
            </div>
          )}
        </ToolPanel>
      </div>
    </div>
  )
}
