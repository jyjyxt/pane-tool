import { Check, Download, FileCode, RotateCcw, Search } from 'lucide-react'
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
  ToolTextarea,
  ToolToggle,
  cn,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

interface IgnoreTemplate {
  id: string
  label: string
  group: 'os' | 'ide' | 'lang' | 'framework' | 'infra'
  rules: string[]
}

const TEMPLATES: readonly IgnoreTemplate[] = [
  {
    id: 'macos',
    label: 'macOS',
    group: 'os',
    rules: ['.DS_Store', '.AppleDouble', '.LSOverride', '._*', '.Spotlight-V100', '.Trashes'],
  },
  {
    id: 'windows',
    label: 'Windows',
    group: 'os',
    rules: ['Thumbs.db', 'ehthumbs.db', 'Desktop.ini', '$RECYCLE.BIN/', '*.lnk'],
  },
  {
    id: 'linux',
    label: 'Linux',
    group: 'os',
    rules: ['*~', '.fuse_hidden*', '.directory', '.Trash-*', '.nfs*'],
  },
  {
    id: 'vscode',
    label: 'VS Code',
    group: 'ide',
    rules: ['.vscode/*', '!.vscode/settings.json', '!.vscode/tasks.json', '!.vscode/extensions.json', '*.code-workspace'],
  },
  {
    id: 'jetbrains',
    label: 'JetBrains / IDEA',
    group: 'ide',
    rules: ['.idea/', '*.iml', '*.iws', 'out/', 'cmake-build-*/'],
  },
  {
    id: 'vim',
    label: 'Vim / Neovim',
    group: 'ide',
    rules: ['*.swp', '*.swo', '*~', '[._]*.s[a-v][a-z]', 'Session.vim', '.netrwhist'],
  },
  {
    id: 'node',
    label: 'Node.js / npm / pnpm',
    group: 'lang',
    rules: [
      'node_modules/',
      'npm-debug.log*',
      'yarn-debug.log*',
      'yarn-error.log*',
      'pnpm-debug.log*',
      '.pnpm-store/',
      '.npm',
      'coverage/',
      '.env',
      '.env.local',
      '.env.*.local',
    ],
  },
  {
    id: 'typescript',
    label: 'TypeScript',
    group: 'lang',
    rules: ['*.tsbuildinfo', 'dist/', 'build/', 'lib-cov/'],
  },
  {
    id: 'python',
    label: 'Python',
    group: 'lang',
    rules: [
      '__pycache__/',
      '*.py[cod]',
      '*$py.class',
      '.venv/',
      'venv/',
      'ENV/',
      '.pytest_cache/',
      '.mypy_cache/',
      '.ruff_cache/',
      'dist/',
      '*.egg-info/',
      '.coverage',
    ],
  },
  {
    id: 'go',
    label: 'Go',
    group: 'lang',
    rules: ['*.exe', '*.exe~', '*.dll', '*.so', '*.dylib', '*.test', '*.out', 'vendor/', 'coverage.txt'],
  },
  {
    id: 'rust',
    label: 'Rust / Cargo',
    group: 'lang',
    rules: ['/target/', '**/*.rs.bk', '*.pdb'],
  },
  {
    id: 'java',
    label: 'Java / Maven / Gradle',
    group: 'lang',
    rules: ['*.class', '*.jar', '*.war', '*.ear', 'target/', '.gradle/', 'build/', 'hs_err_pid*'],
  },
  {
    id: 'swift',
    label: 'Swift / Xcode',
    group: 'lang',
    rules: ['.build/', 'DerivedData/', '*.xcuserstate', '*.xcworkspace/xcuserdata/', 'Pods/'],
  },
  {
    id: 'cpp',
    label: 'C / C++',
    group: 'lang',
    rules: ['*.o', '*.obj', '*.a', '*.lib', '*.so', '*.dylib', '*.out', 'build/', 'CMakeCache.txt', 'CMakeFiles/'],
  },
  {
    id: 'php',
    label: 'PHP / Composer',
    group: 'lang',
    rules: ['vendor/', 'composer.phar', '.phpunit.result.cache', '.env'],
  },
  {
    id: 'nextjs',
    label: 'Next.js',
    group: 'framework',
    rules: ['.next/', 'out/', 'next-env.d.ts', '.vercel/'],
  },
  {
    id: 'vite',
    label: 'Vite / Astro',
    group: 'framework',
    rules: ['dist/', 'dist-ssr/', '*.local', '.vite/', '.astro/'],
  },
  {
    id: 'flutter',
    label: 'Flutter / Dart',
    group: 'framework',
    rules: ['.dart_tool/', '.flutter-plugins', '.flutter-plugins-dependencies', '.packages', 'build/', '.pub-cache/'],
  },
  {
    id: 'rails',
    label: 'Ruby on Rails',
    group: 'framework',
    rules: ['log/*.log', 'tmp/', 'storage/', 'public/assets/', '.byebug_history', 'config/master.key'],
  },
  {
    id: 'docker',
    label: 'Docker',
    group: 'infra',
    rules: ['.docker/', 'docker-compose.override.yml', '*.pid'],
  },
  {
    id: 'terraform',
    label: 'Terraform / OpenTofu',
    group: 'infra',
    rules: ['.terraform/', '*.tfstate', '*.tfstate.*', 'crash.log', 'override.tf', '*.tfvars', '.terraform.lock.hcl'],
  },
  {
    id: 'env-secrets',
    label: 'Secrets & Certs',
    group: 'infra',
    rules: ['.env', '.env.*', '!.env.example', '*.pem', '*.key', '*.p12', '*.crt', 'id_rsa*'],
  },
]

const STACK_SHORTCUTS: Array<{ label: string; ids: string[] }> = [
  { label: 'React / Vite / TS', ids: ['macos', 'windows', 'vscode', 'node', 'typescript', 'vite', 'env-secrets'] },
  { label: 'Next.js Fullstack', ids: ['macos', 'vscode', 'node', 'typescript', 'nextjs', 'env-secrets'] },
  { label: 'Python AI / API', ids: ['macos', 'linux', 'vscode', 'python', 'docker', 'env-secrets'] },
  { label: 'Go / Rust Backend', ids: ['macos', 'linux', 'vscode', 'go', 'rust', 'docker'] },
]

const COPY: Record<
  LocaleId,
  {
    pickerTitle: string
    searchPlaceholder: string
    shortcutsLabel: string
    customRulesLabel: string
    customRulesPlaceholder: string
    dedupeLabel: string
    headersLabel: string
    clearBtn: string
    outputTitle: string
    downloadBtn: string
    statTemplates: string
    statRules: string
    statLines: string
  }
> = {
  en: {
    pickerTitle: 'Select Languages, Frameworks, IDEs & OS',
    searchPlaceholder: 'Filter templates (e.g. node, python, docker, macos)...',
    shortcutsLabel: 'Quick Stacks',
    customRulesLabel: 'Custom Additional Rules (one per line)',
    customRulesPlaceholder: '# e.g.\n*.local.json\nscratch/\n!important.log',
    dedupeLabel: 'Deduplicate overlapping rules',
    headersLabel: 'Include section comments',
    clearBtn: 'Clear Selection',
    outputTitle: 'Generated .gitignore',
    downloadBtn: 'Download .gitignore',
    statTemplates: 'Selected Stacks',
    statRules: 'Unique Rules',
    statLines: 'Total Lines',
  },
  'zh-CN': {
    pickerTitle: '选择语言、框架、编辑器与操作系统模板',
    searchPlaceholder: '搜索模板（如 node、python、docker、macos）…',
    shortcutsLabel: '常用技术栈一键组合',
    customRulesLabel: '自定义追加规则（每行一条）',
    customRulesPlaceholder: '# 例如：\n*.local.json\nscratch/\n!important.log',
    dedupeLabel: '自动去重重复规则',
    headersLabel: '保留分组注释标题',
    clearBtn: '清空所选',
    outputTitle: '合并生成的 .gitignore',
    downloadBtn: '下载 .gitignore',
    statTemplates: '已选模板',
    statRules: '有效规则数',
    statLines: '输出总行数',
  },
  ja: {
    pickerTitle: '言語・フレームワーク・IDE・OS を選択',
    searchPlaceholder: 'テンプレート検索（例: node, python, docker, macos）...',
    shortcutsLabel: 'クイック構成',
    customRulesLabel: 'カスタム追加ルール（1行1ルール）',
    customRulesPlaceholder: '# 例:\n*.local.json\nscratch/\n!important.log',
    dedupeLabel: '重複ルールを自動除去',
    headersLabel: 'セクション見出しを含める',
    clearBtn: '選択クリア',
    outputTitle: '生成された .gitignore',
    downloadBtn: '.gitignore 保存',
    statTemplates: '選択テンプレート',
    statRules: '有効ルール数',
    statLines: '合計行数',
  },
}

export function GitignoreGeneratorTool() {
  const copy = useLocalizedCopy(COPY)
  const [selected, setSelected] = useState<string[]>([
    'macos',
    'vscode',
    'node',
    'typescript',
    'vite',
    'env-secrets',
  ])
  const [query, setQuery] = useState('')
  const [customRules, setCustomRules] = useState('')
  const [dedupe, setDedupe] = useState(true)
  const [includeHeaders, setIncludeHeaders] = useState(true)

  const filteredTemplates = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return TEMPLATES
    return TEMPLATES.filter(
      (t) => t.label.toLowerCase().includes(q) || t.id.includes(q) || t.group.includes(q),
    )
  }, [query])

  const { output, ruleCount } = useMemo(() => {
    const seen = new Set<string>()
    const sections: string[] = []
    let count = 0

    for (const tpl of TEMPLATES) {
      if (!selected.includes(tpl.id)) continue
      const kept: string[] = []
      for (const rule of tpl.rules) {
        if (dedupe && seen.has(rule)) continue
        seen.add(rule)
        kept.push(rule)
        count++
      }
      if (kept.length > 0) {
        sections.push(includeHeaders ? `# === ${tpl.label} ===\n${kept.join('\n')}` : kept.join('\n'))
      }
    }

    const extra = customRules
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => {
        if (!l) return false
        if (l.startsWith('#')) return true
        if (dedupe && seen.has(l)) return false
        seen.add(l)
        count++
        return true
      })

    if (extra.length > 0) {
      sections.push(includeHeaders ? `# === Custom Rules ===\n${extra.join('\n')}` : extra.join('\n'))
    }

    return { output: sections.join('\n\n'), ruleCount: count }
  }, [selected, customRules, dedupe, includeHeaders])

  const toggle = (id: string) => {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  const handleDownload = () => {
    if (!output) return
    const blob = new Blob([output + '\n'], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = '.gitignore'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="pt-label mr-1">{copy.shortcutsLabel}</span>
        {STACK_SHORTCUTS.map((s) => (
          <ToolButton
            key={s.label}
            variant="secondary"
            size="sm"
            onClick={() => setSelected(s.ids)}
          >
            {s.label}
          </ToolButton>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        <ToolPanel
          className="lg:col-span-6"
          eyebrow="TEMPLATES"
          title={copy.pickerTitle}
          actions={
            <ToolButton size="sm" variant="ghost" onClick={() => setSelected([])}>
              <RotateCcw className="h-3.5 w-3.5" />
              {copy.clearBtn}
            </ToolButton>
          }
        >
          <div className="space-y-3.5">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--pt-ink-muted)]" />
              <ToolInput
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={copy.searchPlaceholder}
                className="w-full pl-8 text-xs"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {filteredTemplates.map((tpl) => {
                const active = selected.includes(tpl.id)
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => toggle(tpl.id)}
                    className={cn(
                      'inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                      active
                        ? 'border-[var(--pt-accent)] bg-[var(--pt-accent)] text-[var(--pt-accent-ink)]'
                        : 'border-[var(--pt-border)] bg-[var(--pt-surface-alt)] text-[var(--pt-ink)] hover:border-[var(--pt-border-strong)]',
                    )}
                  >
                    {active && <Check className="h-3 w-3" />}
                    <span>{tpl.label}</span>
                  </button>
                )
              })}
            </div>

            <div className="flex flex-wrap gap-4 border-t border-[var(--pt-border-subtle)] pt-3">
              <ToolToggle checked={dedupe} onChange={setDedupe} label={copy.dedupeLabel} />
              <ToolToggle
                checked={includeHeaders}
                onChange={setIncludeHeaders}
                label={copy.headersLabel}
              />
            </div>

            <ToolField label={copy.customRulesLabel}>
              <ToolTextarea
                rows={4}
                value={customRules}
                onChange={(e) => setCustomRules(e.target.value)}
                placeholder={copy.customRulesPlaceholder}
                className="pt-mono text-xs"
              />
            </ToolField>
          </div>
        </ToolPanel>

        <div className="space-y-4 lg:col-span-6">
          <div className="grid grid-cols-3 gap-2.5">
            <StatTile label={copy.statTemplates} value={selected.length} />
            <StatTile label={copy.statRules} value={ruleCount} />
            <StatTile label={copy.statLines} value={output ? output.split('\n').length : 0} />
          </div>

          <ToolPanel
            eyebrow="GITIGNORE"
            title={copy.outputTitle}
            actions={
              <div className="flex items-center gap-2">
                <ToolBadge tone="accent">
                  <FileCode className="h-3 w-3" />
                  .gitignore
                </ToolBadge>
                <ToolButton size="sm" variant="ghost" onClick={handleDownload} disabled={!output}>
                  <Download className="h-3.5 w-3.5" />
                  {copy.downloadBtn}
                </ToolButton>
                <CopyButton value={output} />
              </div>
            }
          >
            <CodeOutput
              value={output}
              copyable={false}
              className="min-h-[340px] max-h-[500px] overflow-auto"
            />
          </ToolPanel>
        </div>
      </div>
    </div>
  )
}
