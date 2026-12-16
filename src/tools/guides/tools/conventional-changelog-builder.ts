import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Parse and lint raw `git log --oneline` commit streams against Conventional Commits 1.0.0, compute recommended SemVer bumps, generate Keep a Changelog / GitHub Release Notes Markdown, and compose spec-compliant git commit commands.',
    specs: [
      {
        label: 'Conventional Commits 1.0.0 Linter',
        value: 'Checks lowercase types, scope syntax, 72-character subject limits, trailing periods, and breaking-change markers line-by-line',
      },
      {
        label: 'Automatic SemVer Bump Calculation',
        value: 'Detects `BREAKING CHANGE` / `!`, `feat`, and `fix`/`perf` commits to suggest the exact next MAJOR, MINOR, or PATCH release version',
      },
      {
        label: 'Keep a Changelog, GitHub & JSON Export',
        value: 'Groups changes by section with optional repo URL auto-linking for commit SHAs and `#PR` numbers, toggleable chores and emoji',
      },
      {
        label: 'Interactive Commit Composer',
        value: 'Guided form with live subject character meter that outputs both the raw multi-line message and a copy-ready `git commit -m` CLI command',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯本地 Git 提交规范检查与发布日志生成工具。直接粘贴 `git log --oneline` 即可按 Conventional Commits 1.0.0 逐条审计格式、自动推导下一 SemVer 版本号，并输出 Keep a Changelog、GitHub Release Notes 或 JSON，同时内置交互式 Commit 构造器。',
    specs: [
      {
        label: 'Conventional Commits 1.0.0 逐行体检',
        value: '自动检测 type 合法性与大小写、空 scope、摘要超过 72 字符、末尾多余句号以及破坏性变更标记',
      },
      {
        label: '智能 SemVer 版本升级推导',
        value: '结合 `!` / `BREAKING CHANGE`、`feat` 与 `fix`/`perf` 记录，自动给出下一 MAJOR / MINOR / PATCH 版本建议',
      },
      {
        label: '多格式发布日志与仓库超链接',
        value: '支持 Keep a Changelog、GitHub Release 与结构化 JSON 导出，填入仓库地址自动为 commit SHA 与 `#PR` 编号生成链接',
      },
      {
        label: '可视化 Commit 拼装向导',
        value: '按步骤选择类型、Scope、正文与破坏性变更注脚，实时生成规范提交文本及可直接复制执行的 `git commit` 命令',
      },
    ],
  },
  ja: {
    summary:
      '`git log --oneline` を貼り付けるだけで Conventional Commits 1.0.0 準拠チェック、推奨 SemVer 算出、Keep a Changelog / GitHub Release ノート生成を一括実行。対話式のコミットメッセージ作成機能も搭載しています。',
    specs: [
      {
        label: 'Conventional Commits 1.0.0 Lint',
        value: '種別名・小文字規則・空スコープ・72 文字上限・末尾ピリオド・破壊的変更表記を 1 行ずつ診断',
      },
      {
        label: '次期 SemVer 自動判定',
        value: '`!` / `BREAKING CHANGE`、`feat`、`fix`/`perf` から次回の MAJOR / MINOR / PATCH バージョンを自動提案',
      },
      {
        label: 'Changelog・GitHub・JSON 出力',
        value: 'リポジトリ URL を指定すればコミット SHA や `#PR` を自動リンク化し、chore 除外や絵文字有無も切替可能',
      },
      {
        label: '対話式 Commit コンポーザー',
        value: '文字数メーター付きフォームから仕様準拠のコミット文と `git commit -m` コマンドを即座に生成',
      },
    ],
  },
}

export default guide
