import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Build production-ready multi-stage Dockerfiles for Node.js, Python FastAPI, Go, Rust, and static Nginx apps with non-root users, BuildKit cache mounts, and health checks — or audit existing Dockerfiles against 12 security and image-bloat rules offline.',
    specs: [
      {
        label: '5 Multi-Stage Templates',
        value: 'Pre-configured Alpine and Distroless multi-stage builds for Node+pnpm, Python venv, static Go, Rust, and unprivileged Nginx',
      },
      {
        label: 'Security & BuildKit Toggles',
        value: 'Toggle non-root USER creation, BuildKit --mount=type=cache, HEALTHCHECK probes, and OCI metadata labels',
      },
      {
        label: '12-Rule Offline Linter',
        value: 'Flags :latest tags, root execution, hardcoded ENV secrets, curl|sh pipes, uncleaned apt caches, ADD misuse, and shell-form CMD',
      },
      {
        label: 'Actionable Score & Fixes',
        value: 'Computes a 0–100 container hygiene score with line numbers and concrete remediation guidance',
      },
    ],
  },
  'zh-CN': {
    summary:
      '生产级 Dockerfile 多阶段构建模板生成器与离线安全审计工具。内置 Node/pnpm、Python FastAPI、Go、Rust Distroless 与非特权 Nginx 5 套精简模板，并提供 12 条安全与镜像体积诊断规则，一键发现 :latest、root 运行、硬编码密钥与缓存膨胀问题。',
    specs: [
      {
        label: '5 套多阶段精简模板',
        value: '覆盖 Node 22+pnpm、Python 3.12+venv、Go 静态二进制、Rust Distroless 与 Unprivileged Nginx',
      },
      {
        label: '安全与 BuildKit 最佳实践',
        value: '一键开关非 root 用户、BuildKit --mount=type=cache 缓存挂载、HEALTHCHECK 探针与 OCI 标签',
      },
      {
        label: '12 条离线 Linter 审计',
        value: '自动定位未锁版本/:latest、USER root、硬编码密钥、curl|sh、未清理 apt 缓存与 ADD 误用等反模式',
      },
      {
        label: '健康评分与修复建议',
        value: '实时给出 0–100 镜像健康分、精确行号与可直接落地的修复方案，并支持一键下载 Dockerfile',
      },
    ],
  },
  ja: {
    summary:
      'Node.js・Python FastAPI・Go・Rust・Nginx 向けの本番マルチステージ Dockerfile 生成ツール＆12ルール静的監査 Linter。非 root 実行や BuildKit キャッシュ設定を切り替え、既存ファイルの脆弱性や肥大化をオフラインで診断します。',
    specs: [
      {
        label: '5種のマルチステージ雛形',
        value: 'Alpine / Distroless を採用した Node+pnpm、Python venv、Go 静的バイナリ、Rust、非特権 Nginx を収録',
      },
      {
        label: 'セキュリティ＆BuildKit 設定',
        value: '非 root USER、--mount=type=cache、HEALTHCHECK、OCI ラベルをトグルで即反映',
      },
      {
        label: '12ルール静的 Linter',
        value: ':latest 指定、root 実行、ENV 秘密鍵直書き、apt キャッシュ残存、ADD 誤用などを自動検出',
      },
      {
        label: 'スコア採点＆修正ガイド',
        value: '0〜100 の監査スコアと行番号付きの具体的な改善案を表示し、Dockerfile を直接ダウンロード可能',
      },
    ],
  },
}

export default guide
