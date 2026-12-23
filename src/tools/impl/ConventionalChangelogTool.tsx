import {
  AlertTriangle,
  CheckCircle2,
  GitCommitHorizontal,
  PenLine,
  Sparkles,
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
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type ModeTab = 'changelog' | 'composer'
type OutputFmt = 'markdown' | 'github' | 'json'

const COMMIT_TYPES = [
  { id: 'feat', section: 'Features', emoji: '✨', bump: 'minor' as const },
  { id: 'fix', section: 'Bug Fixes', emoji: '🐛', bump: 'patch' as const },
  { id: 'perf', section: 'Performance Improvements', emoji: '⚡', bump: 'patch' as const },
  { id: 'refactor', section: 'Code Refactoring', emoji: '♻️', bump: 'none' as const },
  { id: 'docs', section: 'Documentation', emoji: '📝', bump: 'none' as const },
  { id: 'style', section: 'Styles', emoji: '💄', bump: 'none' as const },
  { id: 'test', section: 'Tests', emoji: '✅', bump: 'none' as const },
  { id: 'build', section: 'Build System', emoji: '📦', bump: 'none' as const },
  { id: 'ci', section: 'Continuous Integration', emoji: '🤖', bump: 'none' as const },
  { id: 'chore', section: 'Chores', emoji: '🔧', bump: 'none' as const },
  { id: 'revert', section: 'Reverts', emoji: '⏪', bump: 'patch' as const },
] as const

const VALID_TYPE_SET = new Set<string>(COMMIT_TYPES.map((t) => t.id))

interface ParsedCommit {
  lineNo: number
  raw: string
  hash?: string
  type?: string
  scope?: string
  breaking: boolean
  subject: string
  prRefs: string[]
  valid: boolean
  issues: string[]
}

function parseSemver(ver: string): [number, number, number] {
  const m = ver.trim().replace(/^v/i, '').match(/^(\d+)\.(\d+)\.(\d+)/)
  if (!m) return [1, 0, 0]
  return [Number(m[1]), Number(m[2]), Number(m[3])]
}

function bumpSemver(ver: string, level: 'major' | 'minor' | 'patch' | 'none'): string {
  const [maj, min, pat] = parseSemver(ver)
  if (level === 'major') return `${maj + 1}.0.0`
  if (level === 'minor') return `${maj}.${min + 1}.0`
  if (level === 'patch') return `${maj}.${min}.${pat + 1}`
  return `${maj}.${min}.${pat}`
}

function parseCommitLines(raw: string): ParsedCommit[] {
  const lines = raw.split(/\r?\n/)
  const out: ParsedCommit[] = []

  lines.forEach((line, idx) => {
    const trimmed = line.trim()
    if (!trimmed) return

    // Support `git log --oneline` optional leading hash (7..40 hex chars)
    let hash: string | undefined
    let header = trimmed
    const hashMatch = trimmed.match(/^([0-9a-f]{7,40})\s+(.*)$/i)
    if (hashMatch) {
      hash = hashMatch[1]
      header = hashMatch[2].trim()
    }

    const issues: string[] = []
    const prRefs = [...header.matchAll(/#(\d+)/g)].map((m) => m[1])
    const ccMatch = header.match(/^([a-zA-Z]+)(?:\(([^)]*)\))?(!)?:(\s*)(.*)$/)

    if (!ccMatch) {
      issues.push('Does not match `type(scope)?: description` format')
      out.push({
        lineNo: idx + 1,
        raw: trimmed,
        hash,
        breaking: /BREAKING[\s-]CHANGE/i.test(header),
        subject: header,
        prRefs,
        valid: false,
        issues,
      })
      return
    }

    const rawType = ccMatch[1]
    const type = rawType.toLowerCase()
    const scope = ccMatch[2]?.trim() || undefined
    const bang = Boolean(ccMatch[3])
    const colonSpace = ccMatch[4]
    const subject = ccMatch[5].trim()
    const breaking = bang || /BREAKING[\s-]CHANGE/i.test(header)

    if (rawType !== type) {
      issues.push(`Type "${rawType}" must be lowercase`)
    }
    if (!VALID_TYPE_SET.has(type)) {
      issues.push(`Unknown commit type "${type}"`)
    }
    if (ccMatch[2] !== undefined && !scope) {
      issues.push('Empty parentheses `()` — omit scope if unused')
    }
    if (!subject) {
      issues.push('Missing commit subject after `: `')
    } else {
      if (!colonSpace.startsWith(' ')) {
        issues.push('Missing required space after `:`')
      }
      if (subject.length > 72) {
        issues.push(`Subject length ${subject.length} exceeds 72 chars`)
      }
      if (subject.endsWith('.')) {
        issues.push('Subject should not end with a trailing period')
      }
    }

    out.push({
      lineNo: idx + 1,
      raw: trimmed,
      hash,
      type,
      scope,
      breaking,
      subject,
      prRefs,
      valid: issues.length === 0,
      issues,
    })
  })

  return out
}

const SAMPLE_GIT_LOG = `a91f4c2 feat(auth)!: drop legacy SHA-1 session cookies in favor of HMAC-SHA256 (#412)
8d30e1b feat(video): add synchronized frame-by-frame A/B comparator (#408)
7b2c990 feat(i18n): add Japanese localization for catalog filters (#404)
5e11a84 fix(pdf): preserve portrait rotation when stamping Bates numbers (#401)
4c8d209 fix(audio): clamp DC offset before RMS normalization (#399)
3f7712a perf(search): index trigram tokens lazily on first command palette open (#395)
2a054ef docs(readme): add keyboard shortcut reference table
19ce04d refactor(theme): extract shared CSS variable tokens for E-Ink mode
0f83b12 Updated dependencies and fixed minor typo.`

const COPY: Record<
  LocaleId,
  {
    tabChangelog: string
    tabComposer: string
    eyebrowInput: string
    titleInput: string
    eyebrowOutput: string
    titleOutput: string
    eyebrowLint: string
    titleLint: string
    eyebrowComposer: string
    titleComposer: string
    gitLogLabel: string
    gitLogHint: string
    loadSample: string
    currentVerLabel: string
    repoUrlLabel: string
    includeChores: string
    includeEmoji: string
    statCommits: string
    statValid: string
    statBreaking: string
    statNextVer: string
    bumpNone: string
    fmtMarkdown: string
    fmtGithub: string
    fmtJson: string
    passBadge: string
    warnBadge: string
    breakingBadge: string
    typeLabel: string
    scopeLabel: string
    subjectLabel: string
    bodyLabel: string
    footerLabel: string
    breakingToggle: string
    breakingDescLabel: string
    subjectMeterHint: string
    rawMsgLabel: string
    gitCmdLabel: string
    sampleBtn: string
  }
> = {
  en: {
    tabChangelog: 'Git Log Linter & Changelog',
    tabComposer: 'Commit Message Composer',
    eyebrowInput: 'Raw Git Log / Commit Stream',
    titleInput: 'Paste `git log --oneline` or Commit Messages',
    eyebrowOutput: 'Generated Release Notes',
    titleOutput: 'Keep a Changelog Markdown, GitHub Notes & JSON',
    eyebrowLint: 'Conventional Commits 1.0.0 Audit',
    titleLint: 'Per-Commit Lint Results & Diagnostics',
    eyebrowComposer: 'Interactive Conventional Commit Builder',
    titleComposer: 'Compose Spec-Compliant Commit & Git CLI Command',
    gitLogLabel: 'Commit Lines (supports optional leading commit SHA)',
    gitLogHint: 'Run `git log v1.4.0..HEAD --oneline` and paste directly here',
    loadSample: 'Load Sample Git Log',
    currentVerLabel: 'Current Version',
    repoUrlLabel: 'Repo URL (optional auto-links)',
    includeChores: 'Include chore / docs / refactor / ci',
    includeEmoji: 'Include section emoji',
    statCommits: 'Parsed Commits',
    statValid: 'Spec Compliant',
    statBreaking: 'Breaking Changes',
    statNextVer: 'Suggested Next SemVer',
    bumpNone: 'No bump needed',
    fmtMarkdown: 'Keep a Changelog',
    fmtGithub: 'GitHub Release',
    fmtJson: 'Structured JSON',
    passBadge: 'VALID',
    warnBadge: 'LINT WARN',
    breakingBadge: 'BREAKING',
    typeLabel: 'Commit Type',
    scopeLabel: 'Scope (optional)',
    subjectLabel: 'Short Subject (imperative mood)',
    bodyLabel: 'Body (optional context)',
    footerLabel: 'Issue / PR Reference (optional)',
    breakingToggle: 'Mark as Breaking Change (`!` + footer)',
    breakingDescLabel: 'BREAKING CHANGE migration note',
    subjectMeterHint: 'Aim ≤ 50 chars (hard limit 72)',
    rawMsgLabel: 'Formatted Commit Message',
    gitCmdLabel: 'Copy-Ready `git commit` Command',
    sampleBtn: 'Sample',
  },
  'zh-CN': {
    tabChangelog: 'Git 日志检查与 Changelog 生成',
    tabComposer: '交互式 Commit 构造器',
    eyebrowInput: '原始 Git 提交记录',
    titleInput: '粘贴 `git log --oneline` 或多行 Commit 信息',
    eyebrowOutput: '自动生成发布日志',
    titleOutput: 'Keep a Changelog、GitHub Release 与 JSON 输出',
    eyebrowLint: 'Conventional Commits 1.0.0 规范审计',
    titleLint: '逐条提交格式校验与问题定位',
    eyebrowComposer: '规范化提交信息向导',
    titleComposer: '可视化拼装标准 Commit 与 Git 命令',
    gitLogLabel: '提交记录（自动识别行首 commit SHA 与 #PR 编号）',
    gitLogHint: '可直接执行 `git log v1.4.0..HEAD --oneline` 后粘贴至此',
    loadSample: '载入示例 Git Log',
    currentVerLabel: '当前版本号',
    repoUrlLabel: '仓库链接（可选，自动生成超链接）',
    includeChores: '包含 chore / docs / refactor / ci 等非功能提交',
    includeEmoji: '章节标题附带 Emoji',
    statCommits: '解析提交数',
    statValid: '符合规范',
    statBreaking: '破坏性变更',
    statNextVer: '建议下一版本',
    bumpNone: '无需升级',
    fmtMarkdown: 'Keep a Changelog',
    fmtGithub: 'GitHub Release',
    fmtJson: '结构化 JSON',
    passBadge: '通过',
    warnBadge: '待修复',
    breakingBadge: '破坏性',
    typeLabel: '提交类型 (Type)',
    scopeLabel: '影响范围 Scope（可选）',
    subjectLabel: '简短摘要（祈使句，不含末尾句号）',
    bodyLabel: '正文说明（可选）',
    footerLabel: '关联 Issue / PR（可选）',
    breakingToggle: '标记为破坏性变更（添加 `!` 与 BREAKING CHANGE 注脚）',
    breakingDescLabel: '破坏性变更迁移说明',
    subjectMeterHint: '建议 ≤ 50 字符（上限 72）',
    rawMsgLabel: '标准 Commit 完整文本',
    gitCmdLabel: '可直接执行的 `git commit` 命令',
    sampleBtn: '示例',
  },
  ja: {
    tabChangelog: 'Git ログ検証＆Changelog 生成',
    tabComposer: 'Commit メッセージ作成',
    eyebrowInput: 'Git コミットログ入力',
    titleInput: '`git log --oneline` またはコミット履歴を貼り付け',
    eyebrowOutput: 'リリースノート自動生成',
    titleOutput: 'Keep a Changelog・GitHub Release・JSON 出力',
    eyebrowLint: 'Conventional Commits 1.0.0 準拠チェック',
    titleLint: 'コミット別 Lint 診断結果',
    eyebrowComposer: 'Conventional Commit ガイド作成',
    titleComposer: '仕様準拠のコミット文と git コマンドを構築',
    gitLogLabel: 'コミット一覧（先頭 SHA・#PR 番号を自動認識）',
    gitLogHint: '`git log v1.4.0..HEAD --oneline` の出力をそのまま貼れます',
    loadSample: 'サンプルログ読込',
    currentVerLabel: '現在バージョン',
    repoUrlLabel: 'リポジトリ URL（任意・自動リンク）',
    includeChores: 'chore / docs / refactor / ci を含める',
    includeEmoji: 'セクション絵文字を付ける',
    statCommits: '解析コミット数',
    statValid: '仕様準拠',
    statBreaking: '破壊的変更',
    statNextVer: '推奨次期 SemVer',
    bumpNone: '更新不要',
    fmtMarkdown: 'Keep a Changelog',
    fmtGithub: 'GitHub Release',
    fmtJson: '構造化 JSON',
    passBadge: '適合',
    warnBadge: '警告',
    breakingBadge: '破壊的',
    typeLabel: 'コミット種別 (Type)',
    scopeLabel: 'スコープ (任意)',
    subjectLabel: '件名（簡潔な命令形・末尾ピリオド不要）',
    bodyLabel: '詳細説明（任意）',
    footerLabel: '関連 Issue / PR（任意）',
    breakingToggle: '破壊的変更としてマーク（`!` ＋フッター）',
    breakingDescLabel: 'BREAKING CHANGE 移行メモ',
    subjectMeterHint: '目安 50 文字以内（上限 72）',
    rawMsgLabel: '生成されたコミットメッセージ',
    gitCmdLabel: 'コピーして使える `git commit` コマンド',
    sampleBtn: 'サンプル',
  },
}

export function ConventionalChangelogTool() {
  const c = useLocalizedCopy(COPY)
  const [tab, setTab] = useState<ModeTab>('changelog')

  // Changelog state
  const [rawLog, setRawLog] = useState('')
  const [currentVersion, setCurrentVersion] = useState('1.4.2')
  const [repoUrl, setRepoUrl] = useState('')
  const [includeChores, setIncludeChores] = useState(false)
  const [includeEmoji, setIncludeEmoji] = useState(true)
  const [outputFmt, setOutputFmt] = useState<OutputFmt>('markdown')

  // Composer state
  const [compType, setCompType] = useState<string>('feat')
  const [compScope, setCompScope] = useState('')
  const [compSubject, setCompSubject] = useState('')
  const [compBody, setCompBody] = useState('')
  const [compBreaking, setCompBreaking] = useState(false)
  const [compBreakingNote, setCompBreakingNote] = useState('')
  const [compRef, setCompRef] = useState('')

  const parsed = useMemo(() => parseCommitLines(rawLog), [rawLog])

  const summary = useMemo(() => {
    const validCount = parsed.filter((p) => p.valid).length
    const breakingCount = parsed.filter((p) => p.breaking).length
    let bump: 'major' | 'minor' | 'patch' | 'none' = 'none'
    for (const item of parsed) {
      if (item.breaking) {
        bump = 'major'
        break
      }
      if (item.type === 'feat') {
        bump = 'minor'
      } else if (
        (item.type === 'fix' || item.type === 'perf' || item.type === 'revert') &&
        bump === 'none'
      ) {
        bump = 'patch'
      }
    }
    const nextVersion = bumpSemver(currentVersion, bump)
    return { validCount, breakingCount, bump, nextVersion }
  }, [parsed, currentVersion])

  const generatedOutput = useMemo(() => {
    if (parsed.length === 0) return ''
    const cleanRepo = repoUrl.trim().replace(/\/+$/, '')
    const now = new Date()
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
    const linkify = (item: ParsedCommit): string => {
      let text = item.subject
      if (cleanRepo) {
        text = text.replace(/#(\d+)/g, `[#$1](${cleanRepo}/issues/$1)`)
      }
      const scopePrefix = item.scope ? `**${item.scope}:** ` : ''
      const hashSuffix = item.hash
        ? cleanRepo
          ? ` ([${item.hash.slice(0, 7)}](${cleanRepo}/commit/${item.hash}))`
          : ` (\`${item.hash.slice(0, 7)}\`)`
        : ''
      return `- ${scopePrefix}${text}${hashSuffix}`
    }

    const breakingItems = parsed.filter((p) => p.breaking)
    const allowedTypes = includeChores
      ? COMMIT_TYPES
      : COMMIT_TYPES.filter((t) => ['feat', 'fix', 'perf', 'revert'].includes(t.id))

    if (outputFmt === 'json') {
      const grouped: Record<string, ParsedCommit[]> = {}
      for (const ct of allowedTypes) {
        const matches = parsed.filter((p) => p.type === ct.id)
        if (matches.length > 0) grouped[ct.id] = matches
      }
      return JSON.stringify(
        {
          version: summary.nextVersion,
          previousVersion: currentVersion,
          bump: summary.bump,
          date: today,
          breakingCount: breakingItems.length,
          breaking: breakingItems,
          sections: grouped,
        },
        null,
        2,
      )
    }

    const lines: string[] = []
    if (outputFmt === 'markdown') {
      lines.push(`## [${summary.nextVersion}] - ${today}`)
    } else {
      lines.push(`# Release v${summary.nextVersion}`)
      lines.push('')
      lines.push(`> Released on ${today} · Bump: \`${summary.bump.toUpperCase()}\``)
    }
    lines.push('')

    if (breakingItems.length > 0) {
      lines.push(`### ${includeEmoji ? '💥 ' : ''}BREAKING CHANGES`)
      lines.push('')
      breakingItems.forEach((item) => lines.push(linkify(item)))
      lines.push('')
    }

    for (const ct of allowedTypes) {
      const matches = parsed.filter((p) => p.type === ct.id)
      if (matches.length === 0) continue
      lines.push(`### ${includeEmoji ? `${ct.emoji} ` : ''}${ct.section}`)
      lines.push('')
      matches.forEach((item) => lines.push(linkify(item)))
      lines.push('')
    }

    return lines.join('\n').trim()
  }, [parsed, repoUrl, includeChores, includeEmoji, outputFmt, summary, currentVersion])

  const composed = useMemo(() => {
    if (!compSubject.trim()) {
      return { header: '', rawMsg: '', gitCmd: '' }
    }
    const scopePart = compScope.trim() ? `(${compScope.trim()})` : ''
    const bangPart = compBreaking ? '!' : ''
    const header = `${compType}${scopePart}${bangPart}: ${compSubject.trim()}`
    const parts = [header]
    if (compBody.trim()) parts.push('', compBody.trim())
    const footers: string[] = []
    if (compBreaking && compBreakingNote.trim()) {
      footers.push(`BREAKING CHANGE: ${compBreakingNote.trim()}`)
    }
    if (compRef.trim()) {
      footers.push(compRef.trim())
    }
    if (footers.length > 0) {
      parts.push('', ...footers)
    }
    const rawMsg = parts.join('\n')
    const shellQuote = (value: string): string => `'${value.replaceAll("'", "'\\''")}'`
    const cmdParts = [`git commit -m ${shellQuote(header)}`]
    if (compBody.trim()) {
      cmdParts.push(`-m ${shellQuote(compBody.trim())}`)
    }
    if (footers.length > 0) {
      cmdParts.push(`-m ${shellQuote(footers.join('\n'))}`)
    }
    return { header, rawMsg, gitCmd: cmdParts.join(' \\\n  ') }
  }, [compType, compScope, compSubject, compBody, compBreaking, compBreakingNote, compRef])

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <ToolButton
          variant={tab === 'changelog' ? 'primary' : 'secondary'}
          onClick={() => setTab('changelog')}
        >
          <GitCommitHorizontal className="h-3.5 w-3.5" />
          {c.tabChangelog}
        </ToolButton>
        <ToolButton
          variant={tab === 'composer' ? 'primary' : 'secondary'}
          onClick={() => setTab('composer')}
        >
          <PenLine className="h-3.5 w-3.5" />
          {c.tabComposer}
        </ToolButton>
      </div>

      {tab === 'changelog' ? (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatTile label={c.statCommits} value={parsed.length} />
            <StatTile
              label={c.statValid}
              value={`${summary.validCount} / ${parsed.length}`}
            />
            <StatTile label={c.statBreaking} value={summary.breakingCount} />
            <StatTile
              label={c.statNextVer}
              value={`v${summary.nextVersion}`}
              sub={summary.bump === 'none' ? c.bumpNone : summary.bump.toUpperCase()}
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-12">
            {/* Input Panel */}
            <ToolPanel
              className="lg:col-span-6"
              eyebrow={c.eyebrowInput}
              title={c.titleInput}
              actions={
                <ToolButton
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setRawLog(SAMPLE_GIT_LOG)
                    setRepoUrl('https://github.com/acme/panetool')
                  }}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {c.loadSample}
                </ToolButton>
              }
            >
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <ToolField label={c.currentVerLabel}>
                    <ToolInput
                      value={currentVersion}
                      onChange={(e) => setCurrentVersion(e.target.value)}
                      className="pt-mono text-xs"
                    />
                  </ToolField>
                  <ToolField label={c.repoUrlLabel}>
                    <ToolInput
                      value={repoUrl}
                      onChange={(e) => setRepoUrl(e.target.value)}
                      placeholder="https://github.com/acme/panetool"
                      className="pt-mono text-xs"
                    />
                  </ToolField>
                </div>

                <ToolField label={c.gitLogLabel} hint={c.gitLogHint}>
                  <ToolTextarea
                    rows={11}
                    value={rawLog}
                    onChange={(e) => setRawLog(e.target.value)}
                    placeholder={SAMPLE_GIT_LOG}
                    className="pt-mono text-xs leading-relaxed"
                  />
                </ToolField>

                <div className="flex flex-wrap gap-4 pt-1">
                  <ToolToggle
                    checked={includeChores}
                    onChange={setIncludeChores}
                    label={c.includeChores}
                  />
                  <ToolToggle
                    checked={includeEmoji}
                    onChange={setIncludeEmoji}
                    label={c.includeEmoji}
                  />
                </div>
              </div>
            </ToolPanel>

            {/* Generated Changelog Panel */}
            <ToolPanel
              className="lg:col-span-6"
              eyebrow={c.eyebrowOutput}
              title={c.titleOutput}
              actions={
                <div className="flex flex-wrap items-center gap-1.5">
                  <ToolButton
                    size="sm"
                    variant={outputFmt === 'markdown' ? 'primary' : 'ghost'}
                    onClick={() => setOutputFmt('markdown')}
                  >
                    {c.fmtMarkdown}
                  </ToolButton>
                  <ToolButton
                    size="sm"
                    variant={outputFmt === 'github' ? 'primary' : 'ghost'}
                    onClick={() => setOutputFmt('github')}
                  >
                    {c.fmtGithub}
                  </ToolButton>
                  <ToolButton
                    size="sm"
                    variant={outputFmt === 'json' ? 'primary' : 'ghost'}
                    onClick={() => setOutputFmt('json')}
                  >
                    {c.fmtJson}
                  </ToolButton>
                </div>
              }
            >
              <CodeOutput value={generatedOutput} className="min-h-[340px] break-normal" />
            </ToolPanel>
          </div>

          {/* Per-Commit Lint Diagnostics */}
          <ToolPanel eyebrow={c.eyebrowLint} title={c.titleLint}>
            <div className="space-y-2">
              {parsed.map((item) => (
                <div
                  key={`${item.lineNo}-${item.raw}`}
                  className="flex flex-col gap-1.5 rounded-lg border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <span className="pt-mono text-[0.75rem] text-[var(--pt-ink-muted)]">
                        L{item.lineNo}
                      </span>
                      {item.hash && (
                        <code className="rounded bg-[var(--pt-surface)] px-1.5 py-0.5 pt-mono text-xs text-[var(--pt-ink-muted)]">
                          {item.hash.slice(0, 7)}
                        </code>
                      )}
                      {item.type && (
                        <ToolBadge tone="accent2">
                          {item.type}
                          {item.scope ? `(${item.scope})` : ''}
                        </ToolBadge>
                      )}
                      {item.breaking && <ToolBadge tone="danger">{c.breakingBadge}</ToolBadge>}
                      <span className="font-medium text-[var(--pt-ink)] break-words">
                        {item.subject}
                      </span>
                    </div>

                    <ToolBadge tone={item.valid ? 'success' : 'danger'}>
                      {item.valid ? (
                        <CheckCircle2 className="h-3 w-3" />
                      ) : (
                        <AlertTriangle className="h-3 w-3" />
                      )}
                      {item.valid ? c.passBadge : c.warnBadge}
                    </ToolBadge>
                  </div>

                  {item.issues.length > 0 && (
                    <ul className="list-disc space-y-0.5 pl-6 text-xs text-[var(--pt-danger)]">
                      {item.issues.map((issue) => (
                        <li key={issue}>{issue}</li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          </ToolPanel>
        </>
      ) : (
        /* Interactive Composer Tab */
        <ToolPanel
          eyebrow={c.eyebrowComposer}
          title={c.titleComposer}
          actions={
            <ToolButton
              size="sm"
              variant="ghost"
              onClick={() => {
                setCompType('feat')
                setCompScope('auth')
                setCompSubject('support PKCE S256 challenge verification')
                setCompRef('Closes #128')
              }}
            >
              <Sparkles className="h-3.5 w-3.5" />
              {c.sampleBtn}
            </ToolButton>
          }
        >
          <div className="grid gap-4 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-6">
              <div className="grid gap-3 sm:grid-cols-2">
                <ToolField label={c.typeLabel}>
                  <ToolSelect value={compType} onChange={(e) => setCompType(e.target.value)}>
                    {COMMIT_TYPES.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.emoji} {t.id} — {t.section}
                      </option>
                    ))}
                  </ToolSelect>
                </ToolField>

                <ToolField label={c.scopeLabel}>
                  <ToolInput
                    value={compScope}
                    onChange={(e) => setCompScope(e.target.value)}
                    placeholder="auth"
                    className="pt-mono text-xs"
                  />
                </ToolField>
              </div>

              <ToolField
                label={c.subjectLabel}
                hint={`${composed.header.length}/72 · ${c.subjectMeterHint}`}
              >
                <ToolInput
                  value={compSubject}
                  onChange={(e) => setCompSubject(e.target.value)}
                  placeholder="support PKCE S256 challenge verification"
                  className="pt-mono text-xs"
                />
              </ToolField>

              <ToolField label={c.bodyLabel}>
                <ToolTextarea
                  rows={3}
                  value={compBody}
                  onChange={(e) => setCompBody(e.target.value)}
                  className="text-xs"
                />
              </ToolField>

              <ToolToggle
                checked={compBreaking}
                onChange={setCompBreaking}
                label={c.breakingToggle}
              />

              {compBreaking && (
                <ToolField label={c.breakingDescLabel}>
                  <ToolInput
                    value={compBreakingNote}
                    onChange={(e) => setCompBreakingNote(e.target.value)}
                    placeholder="Drop Node 18 support; upgrade to Node 20+"
                    className="text-xs"
                  />
                </ToolField>
              )}

              <ToolField label={c.footerLabel}>
                <ToolInput
                  value={compRef}
                  onChange={(e) => setCompRef(e.target.value)}
                  placeholder="Closes #128"
                  className="pt-mono text-xs"
                />
              </ToolField>
            </div>

            <div className="space-y-3 lg:col-span-6">
              <ToolField
                label={c.rawMsgLabel}
                actions={<CopyButton value={composed.rawMsg} />}
              >
                <CodeOutput value={composed.rawMsg} copyable={false} className="break-normal" />
              </ToolField>

              <ToolField
                label={c.gitCmdLabel}
                actions={<CopyButton value={composed.gitCmd} />}
              >
                <CodeOutput value={composed.gitCmd} copyable={false} className="break-normal" />
              </ToolField>
            </div>
          </div>
        </ToolPanel>
      )}
    </div>
  )
}
