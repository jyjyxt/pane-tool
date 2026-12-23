import {
  CheckCircle2,
  Filter,
  FolderTree,
  Sparkles,
  XCircle,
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
  ToolToggle,
} from '#/components/ui/Primitives'
import { useI18n, useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type Mode = 'single' | 'gitignore'
type FilterView = 'all' | 'matched' | 'unmatched'
type PresetKey = 'monorepo' | 'nextjs' | 'gha' | 'docker' | 'python'

interface GlobOptions {
  nocase: boolean
  dot: boolean
  matchBase: boolean
}

interface GlobToken {
  raw: string
  kind: 'globstar' | 'wildcard' | 'single' | 'class' | 'brace' | 'negation' | 'literal'
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function tokenizeGlob(pattern: string): GlobToken[] {
  const tokens: GlobToken[] = []
  let i = 0
  if (pattern.startsWith('!')) {
    tokens.push({ raw: '!', kind: 'negation' })
    i = 1
  }
  while (i < pattern.length) {
    if (pattern.startsWith('**', i)) {
      tokens.push({ raw: '**', kind: 'globstar' })
      i += 2
    } else if (pattern[i] === '*') {
      tokens.push({ raw: '*', kind: 'wildcard' })
      i += 1
    } else if (pattern[i] === '?') {
      tokens.push({ raw: '?', kind: 'single' })
      i += 1
    } else if (pattern[i] === '[') {
      const close = pattern.indexOf(']', i + 1)
      if (close !== -1) {
        tokens.push({ raw: pattern.slice(i, close + 1), kind: 'class' })
        i = close + 1
      } else {
        tokens.push({ raw: '[', kind: 'literal' })
        i += 1
      }
    } else if (pattern[i] === '{') {
      const close = pattern.indexOf('}', i + 1)
      if (close !== -1) {
        tokens.push({ raw: pattern.slice(i, close + 1), kind: 'brace' })
        i = close + 1
      } else {
        tokens.push({ raw: '{', kind: 'literal' })
        i += 1
      }
    } else {
      let start = i
      while (
        i < pattern.length &&
        !['*', '?', '[', '{'].includes(pattern[i])
      ) {
        i++
      }
      tokens.push({ raw: pattern.slice(start, i), kind: 'literal' })
    }
  }
  return tokens
}

function findMatchingBrace(pat: string, openIdx: number): { close: number; alts: string[] } | null {
  let depth = 0
  let partStart = openIdx + 1
  const alts: string[] = []
  for (let j = openIdx; j < pat.length; j++) {
    const c = pat[j]
    if (c === '\\' && j + 1 < pat.length) {
      j++
      continue
    }
    if (c === '[') {
      const closeBracket = pat.indexOf(']', j + 1)
      if (closeBracket !== -1) {
        j = closeBracket
        continue
      }
    }
    if (c === '{') {
      depth++
    } else if (c === '}') {
      depth--
      if (depth === 0) {
        alts.push(pat.slice(partStart, j))
        return { close: j, alts }
      }
    } else if (c === ',' && depth === 1) {
      alts.push(pat.slice(partStart, j))
      partStart = j + 1
    }
  }
  return null
}

function compileGlobBody(pat: string, opts: GlobOptions, atStartOfSegment: boolean): string {
  let re = ''
  let i = 0
  while (i < pat.length) {
    const ch = pat[i]
    if (ch === '\\' && i + 1 < pat.length) {
      re += escapeRegExp(pat[i + 1])
      i += 2
      continue
    }
    if (pat.startsWith('**/', i)) {
      re += opts.dot ? '(?:.+/)?' : '(?:(?:[^./][^/]*/)+)?'
      i += 3
      continue
    }
    if (pat.startsWith('/**', i) && i + 3 === pat.length) {
      re += opts.dot ? '(?:/.*)?' : '(?:/(?:[^./][^/]*)(?:/[^./][^/]*)*)?'
      i += 3
      continue
    }
    if (pat.startsWith('**', i)) {
      re += opts.dot ? '.*' : '(?:[^./][^/]*(?:/[^./][^/]*)*)?'
      i += 2
      continue
    }
    if (ch === '*') {
      const atSegmentStart = (i === 0 && atStartOfSegment) || pat[i - 1] === '/'
      if (!opts.dot && atSegmentStart) {
        re += '(?!\\.)[^/]*'
      } else {
        re += '[^/]*'
      }
      i += 1
      continue
    }
    if (ch === '?') {
      const atSegmentStart = (i === 0 && atStartOfSegment) || pat[i - 1] === '/'
      re += !opts.dot && atSegmentStart ? '(?!\\.)[^/]' : '[^/]'
      i += 1
      continue
    }
    if (ch === '[') {
      const close = pat.indexOf(']', i + 1)
      if (close > i + 1) {
        let body = pat.slice(i + 1, close)
        if (body.startsWith('!')) body = '^' + body.slice(1)
        re += `[${body}]`
        i = close + 1
        continue
      }
    }
    if (ch === '{') {
      const brace = findMatchingBrace(pat, i)
      if (brace) {
        const atSegmentStart = (i === 0 && atStartOfSegment) || pat[i - 1] === '/'
        const compiledAlts = brace.alts.map((alt) =>
          compileGlobBody(alt, opts, atSegmentStart),
        )
        re += `(?:${compiledAlts.join('|')})`
        i = brace.close + 1
        continue
      }
    }
    re += escapeRegExp(ch)
    i += 1
  }
  return re
}

/**
 * Compiles a glob expression into a JavaScript RegExp supporting:
 * `**`, `*`, `?`, `[abc]`/`[!abc]`, `{a,b,c}`, leading `/` anchoring,
 * trailing `/` directory matching, dotfile rules, and matchBase.
 */
function compileGlobToRegex(
  rawPattern: string,
  opts: GlobOptions,
  isGitignoreRule = false,
): { regex: RegExp; source: string; negated: boolean } {
  let pat = rawPattern.trim()
  let negated = false
  if (pat.startsWith('!')) {
    negated = true
    pat = pat.slice(1)
  }

  const dirOnly = pat.endsWith('/')
  if (dirOnly) pat = pat.slice(0, -1)

  const anchoredLeading = pat.startsWith('/')
  if (anchoredLeading) pat = pat.slice(1)

  const hasSlash = pat.includes('/')
  const shouldMatchBase = !anchoredLeading && !hasSlash && (isGitignoreRule || opts.matchBase)

  const re = compileGlobBody(pat, opts, true)

  const prefix = shouldMatchBase
    ? opts.dot
      ? '^(?:.+/)?'
      : '^(?:(?:[^./][^/]*/)+)?'
    : '^'
  const suffix = dirOnly ? '(?:/.*)?$' : isGitignoreRule ? '(?:/.*)?$' : '$'
  const source = `${prefix}${re}${suffix}`
  const flags = opts.nocase ? 'i' : ''
  return { regex: new RegExp(source, flags), source, negated }
}

interface PresetDef {
  mode: Mode
  singlePattern: string
  multiRules: string
  paths: string
}

const PRESETS: Record<PresetKey, PresetDef> = {
  monorepo: {
    mode: 'single',
    singlePattern: 'packages/*/src/**/*.{ts,tsx}',
    multiRules: `# Dependencies & build artifacts\nnode_modules/\ndist/\n*.tsbuildinfo\n\n# Logs & env\n*.log\n.env*\n!.env.example`,
    paths: [
      'packages/ui/src/Button.tsx',
      'packages/ui/src/hooks/useTheme.ts',
      'packages/ui/src/styles.css',
      'packages/core/src/index.ts',
      'packages/core/dist/index.js',
      'packages/core/src/.internal/secret.ts',
      'apps/web/src/App.tsx',
      'README.md',
      '.env.local',
      '.env.example',
      'node_modules/react/index.js',
      'debug.log',
    ].join('\n'),
  },
  nextjs: {
    mode: 'gitignore',
    singlePattern: 'src/app/**/page.{ts,tsx}',
    multiRules: `# Next.js / Vite ignore rules\nnode_modules/\n.next/\ndist/\n*.log\n.env*.local\n!.env.example\npublic/temp/*\n!public/temp/.gitkeep`,
    paths: [
      'src/app/page.tsx',
      'src/app/blog/[slug]/page.tsx',
      'src/components/Header.tsx',
      '.next/cache/webpack/client.pack',
      'dist/assets/index-a1b2.js',
      'node_modules/next/package.json',
      '.env.local',
      '.env.production.local',
      '.env.example',
      'public/temp/preview.png',
      'public/temp/.gitkeep',
      'npm-debug.log',
    ].join('\n'),
  },
  gha: {
    mode: 'single',
    singlePattern: 'src/**/*.{ts,tsx,css}',
    multiRules: `src/**\npackage.json\npnpm-lock.yaml\n!**/*.test.ts\n!**/*.md`,
    paths: [
      'src/index.ts',
      'src/components/Card.tsx',
      'src/styles/theme.css',
      'src/utils/math.test.ts',
      'src/README.md',
      'docs/guide.md',
      'package.json',
      'pnpm-lock.yaml',
      '.github/workflows/ci.yml',
    ].join('\n'),
  },
  docker: {
    mode: 'gitignore',
    singlePattern: '**/*.{md,log}',
    multiRules: `# .dockerignore\n.git/\nnode_modules/\n**/__tests__/\n*.md\n!README.md\n.env*`,
    paths: [
      'Dockerfile',
      'package.json',
      'src/server.ts',
      'src/__tests__/server.test.ts',
      '.git/HEAD',
      'node_modules/fastify/index.js',
      'README.md',
      'CONTRIBUTING.md',
      '.env.production',
    ].join('\n'),
  },
  python: {
    mode: 'gitignore',
    singlePattern: 'src/**/test_*.py',
    multiRules: `# Python .gitignore\n__pycache__/\n*.py[cod]\n.venv/\n*.egg-info/\ndist/\n!dist/README.txt`,
    paths: [
      'src/app/main.py',
      'src/app/test_main.py',
      'src/app/__pycache__/main.cpython-312.pyc',
      'src/app/legacy.pyo',
      '.venv/bin/python',
      'my_pkg.egg-info/PKG-INFO',
      'dist/my_pkg-1.0.whl',
      'dist/README.txt',
      'pyproject.toml',
    ].join('\n'),
  },
}

interface PathEvalResult {
  path: string
  matched: boolean
  decidingRule?: { line: number; rule: string; negated: boolean }
}

interface CopyBundle {
  presetsTitle: string
  presetsEyebrow: string
  presetNames: Record<PresetKey, string>
  modeSingle: string
  modeGitignore: string
  patternTitle: string
  patternEyebrowSingle: string
  patternEyebrowMulti: string
  patternLabelSingle: string
  patternLabelMulti: string
  nocaseLabel: string
  dotLabel: string
  matchBaseLabel: string
  regexLabel: string
  tokensLabel: string
  pathsTitle: string
  pathsEyebrow: string
  resultsTitle: string
  resultsEyebrow: string
  filterAll: string
  filterMatched: string
  filterUnmatched: string
  statTotal: string
  statMatched: string
  statUnmatched: string
  statRules: string
  matchedBadge: string
  ignoredBadge: string
  keptBadge: string
  unmatchedBadge: string
  copyMatched: string
  rulePrefix: string
  noMatchRule: string
  tokenHints: Record<GlobToken['kind'], string>
}

const COPY: Record<LocaleId, CopyBundle> = {
  en: {
    presetsTitle: 'Project Presets',
    presetsEyebrow: 'TEST REAL MONOREPO, .GITIGNORE, CI & DOCKERIGNORE PATTERNS',
    presetNames: {
      monorepo: 'TS Monorepo',
      nextjs: 'Next.js / Vite .gitignore',
      gha: 'GitHub Actions paths:',
      docker: '.dockerignore',
      python: 'Python Package',
    },
    modeSingle: 'Single Glob Tester',
    modeGitignore: '.gitignore Multi-Rule Evaluator',
    patternTitle: 'Glob Pattern / Ignore Rules',
    patternEyebrowSingle: 'SUPPORTS *, **, ?, [abc], {a,b}, AND !NEGATION',
    patternEyebrowMulti: 'CASCADING LINE-BY-LINE EVALUATION · SHOWS DECIDING RULE LINE',
    patternLabelSingle: 'Glob Pattern',
    patternLabelMulti: 'Ignore / Filter Rules (one per line, # comments, ! to re-include)',
    nocaseLabel: 'Case-Insensitive (nocase)',
    dotLabel: 'Match Dotfiles (.env, .git)',
    matchBaseLabel: 'Match Basename (no /)',
    regexLabel: 'Compiled RegExp Equivalent',
    tokensLabel: 'Syntax Breakdown',
    pathsTitle: 'Test File Paths (one per line)',
    pathsEyebrow: 'PASTE `git ls-files` OR `find .` OUTPUT',
    resultsTitle: 'Evaluation Results',
    resultsEyebrow: 'REAL-TIME MATCH & RULE ATTRIBUTION',
    filterAll: 'All',
    filterMatched: 'Matched / Ignored',
    filterUnmatched: 'Unmatched / Kept',
    statTotal: 'Test Paths',
    statMatched: 'Matched',
    statUnmatched: 'Unmatched',
    statRules: 'Active Rules',
    matchedBadge: 'MATCH',
    ignoredBadge: 'IGNORED',
    keptBadge: 'KEPT',
    unmatchedBadge: 'MISS',
    copyMatched: 'Copy Matched Paths',
    rulePrefix: 'Line',
    noMatchRule: 'No rule matched',
    tokenHints: {
      globstar: 'Matches 0+ nested directories',
      wildcard: 'Matches any chars except /',
      single: 'Matches 1 char except /',
      class: 'Character class / range',
      brace: 'Brace alternation set',
      negation: 'Negates match result',
      literal: 'Literal path segment',
    },
  },
  'zh-CN': {
    presetsTitle: '常用项目预设场景',
    presetsEyebrow: '一键测试 Monorepo、.gitignore、CI 触发路径与 .dockerignore',
    presetNames: {
      monorepo: 'TS Monorepo',
      nextjs: 'Next.js / Vite .gitignore',
      gha: 'GitHub Actions paths',
      docker: '.dockerignore',
      python: 'Python 项目规则',
    },
    modeSingle: '单条 Glob 模式测试',
    modeGitignore: '.gitignore 多行级联规则调试',
    patternTitle: 'Glob 表达式 / 忽略规则',
    patternEyebrowSingle: '支持 *、**、?、[abc]、{a,b} 与 ! 取反语法',
    patternEyebrowMulti: '逐行按顺序级联求值 · 精确指出最终生效的规则行号',
    patternLabelSingle: 'Glob 模式表达式',
    patternLabelMulti: '多行规则（每行一条，# 注释，! 反选重新包含）',
    nocaseLabel: '忽略大小写 (nocase)',
    dotLabel: '匹配隐藏点文件 (.env/.git)',
    matchBaseLabel: '无斜杠时匹配任意目录文件名',
    regexLabel: '等效编译正则表达式 (RegExp)',
    tokensLabel: '语法词法拆解',
    pathsTitle: '待测试文件路径列表（每行一个）',
    pathsEyebrow: '可直接粘贴 `git ls-files` 或 `find .` 输出结果',
    resultsTitle: '路径匹配与规则归因结果',
    resultsEyebrow: '实时显示命中状态与最终生效规则',
    filterAll: '全部',
    filterMatched: '已命中 / 已忽略',
    filterUnmatched: '未命中 / 保留',
    statTotal: '路径总数',
    statMatched: '命中 / 忽略',
    statUnmatched: '未命中 / 保留',
    statRules: '有效规则数',
    matchedBadge: '命中',
    ignoredBadge: '已忽略',
    keptBadge: '保留',
    unmatchedBadge: '未命中',
    copyMatched: '复制命中路径',
    rulePrefix: '第',
    noMatchRule: '未触发任何规则',
    tokenHints: {
      globstar: '跨任意层级目录递归匹配',
      wildcard: '匹配除 / 外任意字符',
      single: '匹配单个非 / 字符',
      class: '字符集 / 字符区间',
      brace: '花括号多选分支',
      negation: '对匹配结果取反',
      literal: '字面路径文本',
    },
  },
  ja: {
    presetsTitle: 'プロジェクトプリセット',
    presetsEyebrow: 'Monorepo・.gitignore・GitHub Actions・.dockerignore を即検証',
    presetNames: {
      monorepo: 'TS Monorepo',
      nextjs: 'Next.js / Vite .gitignore',
      gha: 'GitHub Actions paths',
      docker: '.dockerignore',
      python: 'Python パッケージ',
    },
    modeSingle: '単一 Glob テスター',
    modeGitignore: '.gitignore 複数ルール評価',
    patternTitle: 'Glob パターン / 無視ルール',
    patternEyebrowSingle: '*, **, ?, [abc], {a,b}, !否定 に対応',
    patternEyebrowMulti: '上から順にカスケード評価し、最終的に効いたルール行を表示',
    patternLabelSingle: 'Glob パターン',
    patternLabelMulti: 'ルール一覧（1行1ルール、# コメント、! 再包含）',
    nocaseLabel: '大文字小文字を区別しない',
    dotLabel: 'ドットファイル (.env/.git) に一致',
    matchBaseLabel: 'スラッシュ無しはファイル名全体で一致',
    regexLabel: '変換された正規表現 (RegExp)',
    tokensLabel: '構文トークン分解',
    pathsTitle: 'テスト対象ファイルパス（1行1件）',
    pathsEyebrow: '`git ls-files` や `find .` の出力をそのまま貼り付け可能',
    resultsTitle: '評価結果＆適用ルール',
    resultsEyebrow: '一致状態と最終決定ルール行をリアルタイム表示',
    filterAll: 'すべて',
    filterMatched: '一致 / 無視',
    filterUnmatched: '不一致 / 維持',
    statTotal: 'テストパス数',
    statMatched: '一致 / 無視',
    statUnmatched: '不一致 / 維持',
    statRules: '有効ルール数',
    matchedBadge: 'MATCH',
    ignoredBadge: 'IGNORED',
    keptBadge: 'KEPT',
    unmatchedBadge: 'MISS',
    copyMatched: '一致パスをコピー',
    rulePrefix: 'Line',
    noMatchRule: '一致ルールなし',
    tokenHints: {
      globstar: '0階層以上のディレクトリに一致',
      wildcard: '/ 以外の任意文字列に一致',
      single: '/ 以外の1文字に一致',
      class: '文字クラス・範囲指定',
      brace: 'ブレース展開（いずれかに一致）',
      negation: '一致結果を反転',
      literal: 'リテラルパス文字列',
    },
  },
}

export function GlobPatternTesterTool() {
  const { locale } = useI18n()
  const copy = useLocalizedCopy(COPY)
  const [mode, setMode] = useState<Mode>('single')
  const [singlePattern, setSinglePattern] = useState('')
  const [multiRules, setMultiRules] = useState('')
  const [pathsText, setPathsText] = useState('')
  const [nocase, setNocase] = useState(false)
  const [dot, setDot] = useState(false)
  const [matchBase, setMatchBase] = useState(true)
  const [filterView, setFilterView] = useState<FilterView>('all')

  const opts: GlobOptions = useMemo(
    () => ({ nocase, dot, matchBase }),
    [dot, matchBase, nocase],
  )

  const paths = useMemo(
    () =>
      pathsText
        .split('\n')
        .map((l) => l.trim().replace(/^\.\//, ''))
        .filter(Boolean),
    [pathsText],
  )

  const singleCompiled = useMemo(() => {
    if (!singlePattern.trim()) return { regex: null as RegExp | null, source: '', negated: false, error: '' }
    try {
      const c = compileGlobToRegex(singlePattern, opts, false)
      return { ...c, error: '' }
    } catch (err) {
      return {
        regex: null,
        source: '',
        negated: false,
        error: err instanceof Error ? err.message : String(err),
      }
    }
  }, [opts, singlePattern])

  const parsedMultiRules = useMemo(() => {
    const out: Array<{ line: number; raw: string; regex: RegExp; negated: boolean }> = []
    const lines = multiRules.split('\n')
    for (let idx = 0; idx < lines.length; idx++) {
      const raw = lines[idx].trim()
      if (!raw || raw.startsWith('#')) continue
      try {
        const compiled = compileGlobToRegex(raw, { ...opts, dot: true }, true)
        out.push({ line: idx + 1, raw, regex: compiled.regex, negated: compiled.negated })
      } catch {
        // skip invalid rule line gracefully
      }
    }
    return out
  }, [multiRules, opts])

  const evaluations: PathEvalResult[] = useMemo(() => {
    if (mode === 'single') {
      if (!singleCompiled.regex) {
        return paths.map((p) => ({ path: p, matched: false }))
      }
      return paths.map((p) => {
        const rawMatch = singleCompiled.regex!.test(p)
        const matched = singleCompiled.negated ? !rawMatch : rawMatch
        return { path: p, matched }
      })
    }

    // .gitignore cascading evaluation
    return paths.map((p) => {
      let ignored = false
      let deciding: PathEvalResult['decidingRule']
      for (const rule of parsedMultiRules) {
        if (rule.regex.test(p)) {
          ignored = !rule.negated
          deciding = { line: rule.line, rule: rule.raw, negated: rule.negated }
        }
      }
      return { path: p, matched: ignored, decidingRule: deciding }
    })
  }, [mode, parsedMultiRules, paths, singleCompiled])

  const matchedCount = useMemo(
    () => evaluations.filter((e) => e.matched).length,
    [evaluations],
  )
  const unmatchedCount = evaluations.length - matchedCount

  const visibleRows = useMemo(() => {
    if (filterView === 'matched') return evaluations.filter((e) => e.matched)
    if (filterView === 'unmatched') return evaluations.filter((e) => !e.matched)
    return evaluations
  }, [evaluations, filterView])

  const matchedPathsCopy = useMemo(
    () =>
      evaluations
        .filter((e) => e.matched)
        .map((e) => e.path)
        .join('\n'),
    [evaluations],
  )

  const tokens = useMemo(() => tokenizeGlob(singlePattern.trim()), [singlePattern])

  const applyPreset = (key: PresetKey) => {
    const p = PRESETS[key]
    setMode(p.mode)
    setSinglePattern(p.singlePattern)
    setMultiRules(p.multiRules)
    setPathsText(p.paths)
    setFilterView('all')
  }

  return (
    <div className="space-y-4">
      <ToolPanel title={copy.presetsTitle} eyebrow={copy.presetsEyebrow}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            {(['monorepo', 'nextjs', 'gha', 'docker', 'python'] as PresetKey[]).map((key) => (
              <ToolButton
                key={key}
                variant="secondary"
                size="sm"
                onClick={() => applyPreset(key)}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{copy.presetNames[key]}</span>
              </ToolButton>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <ToolButton
              variant={mode === 'single' ? 'primary' : 'ghost'}
              size="sm"
              onClick={() => setMode('single')}
            >
              {copy.modeSingle}
            </ToolButton>
            <ToolButton
              variant={mode === 'gitignore' ? 'primary' : 'ghost'}
              size="sm"
              onClick={() => setMode('gitignore')}
            >
              {copy.modeGitignore}
            </ToolButton>
          </div>
        </div>
      </ToolPanel>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label={copy.statTotal} value={evaluations.length} />
        <StatTile label={copy.statMatched} value={matchedCount} />
        <StatTile label={copy.statUnmatched} value={unmatchedCount} />
        <StatTile
          label={copy.statRules}
          value={mode === 'single' ? (singlePattern.trim() ? 1 : 0) : parsedMultiRules.length}
        />
      </div>

      <ToolPanel
        title={copy.patternTitle}
        eyebrow={mode === 'single' ? copy.patternEyebrowSingle : copy.patternEyebrowMulti}
      >
        <div className="space-y-3">
          {mode === 'single' ? (
            <ToolField label={copy.patternLabelSingle}>
              <ToolInput
                value={singlePattern}
                onChange={(e) => setSinglePattern(e.target.value)}
                placeholder={PRESETS.monorepo.singlePattern}
                className="pt-mono text-sm"
                spellCheck={false}
              />
            </ToolField>
          ) : (
            <ToolField label={copy.patternLabelMulti}>
              <ToolTextarea
                rows={6}
                value={multiRules}
                onChange={(e) => setMultiRules(e.target.value)}
                placeholder={PRESETS.monorepo.multiRules}
                className="pt-mono text-xs"
                spellCheck={false}
              />
            </ToolField>
          )}

          <div className="flex flex-wrap items-center gap-4">
            <ToolToggle checked={nocase} onChange={setNocase} label={copy.nocaseLabel} />
            {mode === 'single' && (
              <>
                <ToolToggle checked={dot} onChange={setDot} label={copy.dotLabel} />
                <ToolToggle
                  checked={matchBase}
                  onChange={setMatchBase}
                  label={copy.matchBaseLabel}
                />
              </>
            )}
          </div>

          {mode === 'single' && singleCompiled.error && (
            <div className="rounded border border-[var(--pt-danger)] bg-[var(--pt-danger)]/10 px-3 py-2 text-xs text-[var(--pt-danger)]">
              {singleCompiled.error}
            </div>
          )}

          {mode === 'single' && singleCompiled.source && (
            <div className="grid gap-3 lg:grid-cols-2">
              <ToolField label={copy.regexLabel}>
                <CodeOutput
                  value={`/${singleCompiled.source}/${nocase ? 'i' : ''}`}
                />
              </ToolField>

              <ToolField label={copy.tokensLabel}>
                <div className="flex flex-wrap gap-1.5 rounded border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-2.5">
                  {tokens.map((tok, i) => (
                    <span
                      key={i}
                      title={copy.tokenHints[tok.kind]}
                      className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 pt-mono text-xs ${
                        tok.kind === 'literal'
                          ? 'border-[var(--pt-border)] bg-[var(--pt-surface-elevated)] text-[var(--pt-ink)]'
                          : 'border-[var(--pt-accent)]/50 bg-[var(--pt-accent)]/15 font-bold text-[var(--pt-accent)]'
                      }`}
                    >
                      <span>{tok.raw}</span>
                    </span>
                  ))}
                </div>
              </ToolField>
            </div>
          )}
        </div>
      </ToolPanel>

      <div className="grid gap-4 lg:grid-cols-2">
        <ToolPanel
          title={copy.pathsTitle}
          eyebrow={copy.pathsEyebrow}
          actions={
            <ToolBadge tone="neutral">
              <FolderTree className="h-3 w-3" />
              {paths.length}
            </ToolBadge>
          }
        >
          <ToolTextarea
            rows={14}
            value={pathsText}
            onChange={(e) => setPathsText(e.target.value)}
            placeholder={PRESETS.monorepo.paths}
            className="pt-mono text-xs leading-relaxed"
            spellCheck={false}
          />
        </ToolPanel>

        <ToolPanel
          title={copy.resultsTitle}
          eyebrow={copy.resultsEyebrow}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1">
                <Filter className="h-3.5 w-3.5 text-[var(--pt-ink-muted)]" />
                <ToolSelect
                  value={filterView}
                  onChange={(e) => setFilterView(e.target.value as FilterView)}
                  className="py-1 text-xs"
                >
                  <option value="all">{copy.filterAll}</option>
                  <option value="matched">{copy.filterMatched}</option>
                  <option value="unmatched">{copy.filterUnmatched}</option>
                </ToolSelect>
              </div>
              <CopyButton value={matchedPathsCopy} label={copy.copyMatched} />
            </div>
          }
        >
          <div className="max-h-[380px] space-y-1.5 overflow-auto">
            {visibleRows.map((row, idx) => (
              <div
                key={`${row.path}-${idx}`}
                className={`flex flex-wrap items-center justify-between gap-2 rounded border px-2.5 py-1.5 text-xs ${
                  row.matched
                    ? mode === 'gitignore'
                      ? 'border-[var(--pt-danger)]/40 bg-[var(--pt-danger)]/5'
                      : 'border-[var(--pt-success)]/40 bg-[var(--pt-success)]/5'
                    : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)]'
                }`}
              >
                <div className="flex min-w-0 flex-1 items-center gap-2">
                  {row.matched ? (
                    mode === 'gitignore' ? (
                      <XCircle className="h-3.5 w-3.5 shrink-0 text-[var(--pt-danger)]" />
                    ) : (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[var(--pt-success)]" />
                    )
                  ) : (
                    <span className="h-2 w-2 shrink-0 rounded-full bg-[var(--pt-border)]" />
                  )}
                  <span
                    className={`pt-mono truncate ${
                      row.matched && mode === 'gitignore'
                        ? 'text-[var(--pt-ink-muted)] line-through'
                        : 'text-[var(--pt-ink)]'
                    }`}
                  >
                    {row.path}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  {mode === 'gitignore' && (
                    <span className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                      {row.decidingRule
                        ? `${copy.rulePrefix} ${row.decidingRule.line}${locale === 'zh-CN' ? ' 行' : ''}: ${row.decidingRule.rule}`
                        : copy.noMatchRule}
                    </span>
                  )}
                  <ToolBadge
                    tone={
                      row.matched
                        ? mode === 'gitignore'
                          ? 'danger'
                          : 'success'
                        : 'neutral'
                    }
                  >
                    {mode === 'gitignore'
                      ? row.matched
                        ? copy.ignoredBadge
                        : copy.keptBadge
                      : row.matched
                        ? copy.matchedBadge
                        : copy.unmatchedBadge}
                  </ToolBadge>
                </div>
              </div>
            ))}
          </div>
        </ToolPanel>
      </div>
    </div>
  )
}
