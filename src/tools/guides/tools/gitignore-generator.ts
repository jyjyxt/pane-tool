import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Combine curated .gitignore templates across 22+ operating systems, IDEs, languages, frameworks, and infrastructure tools. Filter templates interactively, add custom patterns, automatically deduplicate overlapping rules, and copy or download a ready-to-commit .gitignore file.',
    specs: [
      {
        label: '22+ Curated Stack Templates',
        value: 'Covers macOS, Windows, Linux, VS Code, JetBrains, Vim, Node, TS, Python, Go, Rust, Java, Swift, C/C++, PHP, Next.js, Vite, Flutter, Docker, Terraform, and Secrets',
      },
      {
        label: 'One-Click Fullstack Combos',
        value: 'Quick stack shortcuts for React/Vite/TS, Next.js Fullstack, Python AI/API, and Go/Rust backends',
      },
      {
        label: 'Smart Rule Deduplication',
        value: 'Merges multiple templates without repeating common rules like dist/ or .env, with toggleable section headers',
      },
      {
        label: 'Custom Rules & .gitignore Export',
        value: 'Append project-specific ignore patterns or negation (!important.log) rules and download .gitignore directly',
      },
    ],
  },
  'zh-CN': {
    summary:
      '多技术栈 .gitignore 模板组合生成器。内置 22+ 精选操作系统、编辑器、主流编程语言、前后端框架与运维工具模板，支持一键套用常用全栈组合、关键词筛选、自定义追加规则、智能去重合并，并可直接下载 .gitignore 文件。',
    specs: [
      {
        label: '22+ 精选技术栈模板',
        value: '涵盖 macOS/Windows/Linux、VS Code/JetBrains/Vim、Node/TS/Python/Go/Rust/Java/Swift/C++/PHP、Next.js/Vite/Flutter、Docker/Terraform 与密钥保护',
      },
      {
        label: '常用全栈一键预设',
        value: '内置 React/Vite/TS、Next.js 全栈、Python AI/API 与 Go/Rust 后端组合快捷按钮',
      },
      {
        label: '智能去重与分组注释',
        value: '多模板合并时自动剔除重复的 dist/、.env 等规则，并支持切换是否保留分组标题注释',
      },
      {
        label: '自定义规则与一键下载',
        value: '支持自由补充项目专属忽略规则与反选例外 (!.env.example)，一键复制或下载标准 .gitignore',
      },
    ],
  },
  ja: {
    summary:
      '22種類以上の OS・エディタ・プログラミング言語・フレームワーク・インフラ向け .gitignore テンプレートを組み合わせて生成するツール。重複ルールの自動除去やカスタムルール追加に対応し、そのままリポジトリへ配置できる .gitignore を出力します。',
    specs: [
      {
        label: '22種以上の定番テンプレート',
        value: 'macOS/Windows/Linux・VS Code/JetBrains・Node/TS/Python/Go/Rust/Java/Swift/Next.js/Vite/Docker/Terraform などを網羅',
      },
      {
        label: 'クイック構成プリセット',
        value: 'React/Vite/TS・Next.js・Python API・Go/Rust 構成をワンクリックで一括選択可能',
      },
      {
        label: '重複ルールの自動クレンジング',
        value: '複数テンプレート間で重複する dist/ や .env などを自動で統合し、見出しコメントの有無も切替可能',
      },
      {
        label: 'カスタム追加＆ファイル保存',
        value: 'プロジェクト固有の無視パターンを追記して .gitignore ファイルとして直接ダウンロード可能',
      },
    ],
  },
}

export default guide
