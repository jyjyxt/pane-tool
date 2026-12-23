import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Layers,
  ShieldAlert,
  ShieldCheck,
  Wrench,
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

type StackTemplate = 'node-pnpm' | 'python-fastapi' | 'go-static' | 'rust-distroless' | 'static-nginx'

interface BuilderConfig {
  stack: StackTemplate
  port: string
  nonRoot: boolean
  healthcheck: boolean
  cacheMount: boolean
  ociLabels: boolean
  entrypointCmd: string
}

interface LintIssue {
  ruleId: string
  severity: 'error' | 'warn' | 'info'
  line?: number
  message: string
  fix: string
}

function buildDockerfile(cfg: BuilderConfig): string {
  const port = cfg.port.trim() || '3000'
  const customCmd = cfg.entrypointCmd.trim()
  const lines: string[] = ['# syntax=docker/dockerfile:1.7']

  if (cfg.stack === 'node-pnpm') {
    lines.push(
      '',
      'FROM node:22-alpine AS builder',
      'WORKDIR /app',
      'RUN corepack enable',
      'COPY package.json pnpm-lock.yaml ./',
      cfg.cacheMount
        ? 'RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store pnpm install --frozen-lockfile'
        : 'RUN pnpm install --frozen-lockfile',
      'COPY . .',
      'RUN pnpm build && pnpm prune --prod',
      '',
      'FROM node:22-alpine AS runtime',
      'WORKDIR /app',
      'ENV NODE_ENV=production',
    )
    if (cfg.ociLabels) {
      lines.push('LABEL org.opencontainers.image.source="https://github.com/org/repo"')
    }
    if (cfg.nonRoot) {
      lines.push(
        'RUN addgroup -S app && adduser -S app -G app',
        'COPY --from=builder --chown=app:app /app/dist ./dist',
        'COPY --from=builder --chown=app:app /app/node_modules ./node_modules',
        'COPY --from=builder --chown=app:app /app/package.json ./package.json',
        'USER app',
      )
    } else {
      lines.push(
        'COPY --from=builder /app/dist ./dist',
        'COPY --from=builder /app/node_modules ./node_modules',
        'COPY --from=builder /app/package.json ./package.json',
      )
    }
    lines.push(`EXPOSE ${port}`)
    if (cfg.healthcheck) {
      lines.push(
        `HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 CMD wget -qO- http://127.0.0.1:${port}/health || exit 1`,
      )
    }
    lines.push(`CMD ${customCmd || '["node", "dist/server.js"]'}`)
  } else if (cfg.stack === 'python-fastapi') {
    lines.push(
      '',
      'FROM python:3.12-slim AS builder',
      'WORKDIR /app',
      'ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1',
      'RUN python -m venv /opt/venv',
      'ENV PATH="/opt/venv/bin:$PATH"',
      'COPY requirements.txt .',
      cfg.cacheMount
        ? 'RUN --mount=type=cache,target=/root/.cache/pip pip install -r requirements.txt'
        : 'RUN pip install --no-cache-dir -r requirements.txt',
      '',
      'FROM python:3.12-slim AS runtime',
      'WORKDIR /app',
      'ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PATH="/opt/venv/bin:$PATH"',
    )
    if (cfg.ociLabels) {
      lines.push('LABEL org.opencontainers.image.title="fastapi-service"')
    }
    lines.push('COPY --from=builder /opt/venv /opt/venv')
    if (cfg.nonRoot) {
      lines.push(
        'RUN groupadd -r app && useradd -r -g app app',
        'COPY --chown=app:app . .',
        'USER app',
      )
    } else {
      lines.push('COPY . .')
    }
    lines.push(`EXPOSE ${port}`)
    if (cfg.healthcheck) {
      lines.push(
        `HEALTHCHECK --interval=30s --timeout=5s --retries=3 CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:${port}/health')" || exit 1`,
      )
    }
    lines.push(`CMD ${customCmd || `["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "${port}"]`}`)
  } else if (cfg.stack === 'go-static') {
    lines.push(
      '',
      'FROM golang:1.23-alpine AS builder',
      'WORKDIR /src',
      'COPY go.mod go.sum ./',
      cfg.cacheMount
        ? 'RUN --mount=type=cache,target=/go/pkg/mod go mod download'
        : 'RUN go mod download',
      'COPY . .',
      'RUN CGO_ENABLED=0 GOOS=linux go build -trimpath -ldflags="-s -w" -o /out/server ./cmd/server',
      '',
      'FROM gcr.io/distroless/static-debian12:nonroot AS runtime',
      'WORKDIR /',
    )
    if (cfg.ociLabels) {
      lines.push('LABEL org.opencontainers.image.description="Static Go binary"')
    }
    lines.push('COPY --from=builder /out/server /server')
    if (cfg.nonRoot) lines.push('USER nonroot:nonroot')
    lines.push(`EXPOSE ${port}`)
    lines.push(`ENTRYPOINT ${customCmd || '["/server"]'}`)
  } else if (cfg.stack === 'rust-distroless') {
    lines.push(
      '',
      'FROM rust:1.83-slim-bookworm AS builder',
      'WORKDIR /app',
      'COPY Cargo.toml Cargo.lock ./',
      'COPY src ./src',
      cfg.cacheMount
        ? 'RUN --mount=type=cache,target=/usr/local/cargo/registry --mount=type=cache,target=/app/target cargo build --release && cp /app/target/release/app /usr/local/bin/app'
        : 'RUN cargo build --release && cp /app/target/release/app /usr/local/bin/app',
      '',
      'FROM gcr.io/distroless/cc-debian12:nonroot AS runtime',
    )
    if (cfg.ociLabels) {
      lines.push('LABEL org.opencontainers.image.description="Rust release service"')
    }
    lines.push('COPY --from=builder /usr/local/bin/app /app')
    if (cfg.nonRoot) lines.push('USER nonroot:nonroot')
    lines.push(`EXPOSE ${port}`)
    lines.push(`ENTRYPOINT ${customCmd || '["/app"]'}`)
  } else {
    lines.push(
      '',
      'FROM node:22-alpine AS builder',
      'WORKDIR /app',
      'COPY package.json package-lock.json ./',
      cfg.cacheMount
        ? 'RUN --mount=type=cache,target=/root/.npm npm ci'
        : 'RUN npm ci',
      'COPY . .',
      'RUN npm run build',
      '',
      'FROM nginxinc/nginx-unprivileged:1.27-alpine AS runtime',
    )
    if (cfg.ociLabels) {
      lines.push('LABEL org.opencontainers.image.description="Static frontend bundle"')
    }
    lines.push(
      'COPY --from=builder /app/dist /usr/share/nginx/html',
      `EXPOSE ${port}`,
    )
    if (cfg.healthcheck) {
      lines.push(
        `HEALTHCHECK --interval=30s --timeout=3s --retries=3 CMD wget -qO- http://127.0.0.1:${port}/ || exit 1`,
      )
    }
    lines.push(`CMD ${customCmd || '["nginx", "-g", "daemon off;"]'}`)
  }

  return lines.join('\n')
}

function lintDockerfile(source: string): { issues: LintIssue[]; score: number; stageCount: number; runCount: number } {
  if (!source.trim()) {
    return { issues: [], score: 0, stageCount: 0, runCount: 0 }
  }
  const rawLines = source.replace(/\r\n?/g, '\n').split('\n')
  const logicalLines: Array<{ lineNo: number; text: string }> = []
  let currentStartLine = 0
  let currentParts: string[] = []

  for (let i = 0; i < rawLines.length; i++) {
    const lineNo = i + 1
    const trimmed = rawLines[i].trim()
    if (!trimmed || trimmed.startsWith('#')) {
      continue
    }
    if (currentParts.length === 0) {
      currentStartLine = lineNo
    }
    if (trimmed.endsWith('\\')) {
      currentParts.push(trimmed.slice(0, -1).trimEnd())
    } else {
      currentParts.push(trimmed)
      const text = currentParts.filter(Boolean).join(' ').trim()
      if (text) {
        logicalLines.push({ lineNo: currentStartLine, text })
      }
      currentParts = []
      currentStartLine = 0
    }
  }
  if (currentParts.length > 0) {
    const text = currentParts.filter(Boolean).join(' ').trim()
    if (text) {
      logicalLines.push({ lineNo: currentStartLine, text })
    }
  }

  const issues: LintIssue[] = []
  let stageCount = 0
  let runCount = 0
  let hasUser = false
  let hasHealthcheck = false
  let hasExpose = false

  logicalLines.forEach(({ lineNo, text: line }) => {

    if (/^FROM\s+/i.test(line)) {
      stageCount++
      if (/:latest(\s|$)/i.test(line) || (!line.includes(':') && !line.includes('@sha256:') && !/scratch/i.test(line))) {
        issues.push({
          ruleId: 'DF-001',
          severity: 'warn',
          line: lineNo,
          message: 'Unpinned or :latest base image tag reduces build reproducibility.',
          fix: 'Pin an explicit minor/major version tag or @sha256 digest (e.g. node:22-alpine).',
        })
      }
    }

    if (/^USER\s+/i.test(line)) {
      hasUser = true
      if (/^USER\s+(root|0)(\s|$)/i.test(line)) {
        issues.push({
          ruleId: 'DF-002',
          severity: 'error',
          line: lineNo,
          message: 'Explicitly switching to USER root exposes the container to privilege escalation.',
          fix: 'Run the final runtime stage as a dedicated non-root user.',
        })
      }
    }

    if (/^HEALTHCHECK\s+/i.test(line)) hasHealthcheck = true
    if (/^EXPOSE\s+/i.test(line)) hasExpose = true

    if (/^RUN\s+/i.test(line)) {
      runCount++
      if (/apt-get\s+install/i.test(line) && !/--no-install-recommends/i.test(line)) {
        issues.push({
          ruleId: 'DF-003',
          severity: 'warn',
          line: lineNo,
          message: 'apt-get install without --no-install-recommends bloats image layers.',
          fix: 'Pass --no-install-recommends and remove /var/lib/apt/lists/* in the same RUN layer.',
        })
      }
      if (/apt-get\s+install/i.test(line) && !/\/var\/lib\/apt\/lists/i.test(line)) {
        issues.push({
          ruleId: 'DF-004',
          severity: 'warn',
          line: lineNo,
          message: 'APT package cache is not cleaned in the same RUN instruction.',
          fix: 'Append `&& rm -rf /var/lib/apt/lists/*` to keep layers slim.',
        })
      }
      if (/pip\s+install/i.test(line) && !/--no-cache-dir/i.test(line) && !/--mount=type=cache/i.test(line)) {
        issues.push({
          ruleId: 'DF-005',
          severity: 'info',
          line: lineNo,
          message: 'pip install caches wheel archives inside the image layer.',
          fix: 'Add `--no-cache-dir` or use BuildKit `--mount=type=cache`.',
        })
      }
      if (/curl\s+.*\|\s*(sh|bash)/i.test(line) || /wget\s+.*\|\s*(sh|bash)/i.test(line)) {
        issues.push({
          ruleId: 'DF-006',
          severity: 'error',
          line: lineNo,
          message: 'Piping remote scripts directly into sh/bash is a supply-chain risk.',
          fix: 'Download, verify SHA-256 checksum, then execute.',
        })
      }
    }

    if (/^ADD\s+/i.test(line) && !/\.tar|\.gz|\.bz2|\.xz|https?:\/\//i.test(line)) {
      issues.push({
        ruleId: 'DF-007',
        severity: 'warn',
        line: lineNo,
        message: 'ADD used where COPY is clearer and safer.',
        fix: 'Replace ADD with COPY unless auto-extracting a local tar archive.',
      })
    }

    if (/^(ENV|ARG)\s+.*(PASSWORD|SECRET|API_KEY|PRIVATE_KEY|TOKEN)\s*=/i.test(line)) {
      issues.push({
        ruleId: 'DF-008',
        severity: 'error',
        line: lineNo,
        message: 'Potential hardcoded secret in ENV/ARG instruction (persisted in image metadata).',
        fix: 'Inject runtime secrets via orchestrator env or BuildKit `--mount=type=secret`.',
      })
    }

    if (/^(CMD|ENTRYPOINT)\s+[^[\s]/i.test(line)) {
      issues.push({
        ruleId: 'DF-009',
        severity: 'info',
        line: lineNo,
        message: 'Shell-form CMD/ENTRYPOINT wraps process in /bin/sh and can swallow SIGTERM.',
        fix: 'Use JSON exec-form array, e.g. `CMD ["node", "server.js"]`.',
      })
    }
  })

  if (!hasUser && !/unprivileged|nonroot/i.test(source)) {
    issues.push({
      ruleId: 'DF-010',
      severity: 'warn',
      message: 'No non-root USER instruction detected; container will run as root by default.',
      fix: 'Create a non-root user or use a `:nonroot` / `-unprivileged` base image.',
    })
  }
  if (!hasHealthcheck && !/distroless/i.test(source)) {
    issues.push({
      ruleId: 'DF-011',
      severity: 'info',
      message: 'Missing HEALTHCHECK instruction for container liveness monitoring.',
      fix: 'Add a lightweight HEALTHCHECK probe if running outside Kubernetes probes.',
    })
  }
  if (!hasExpose && source.trim().length > 0) {
    issues.push({
      ruleId: 'DF-012',
      severity: 'info',
      message: 'No EXPOSE port documented in Dockerfile.',
      fix: 'Add `EXPOSE <port>` to document the listening port.',
    })
  }

  let penalty = 0
  for (const i of issues) {
    penalty += i.severity === 'error' ? 22 : i.severity === 'warn' ? 10 : 4
  }
  const score = Math.max(0, 100 - penalty)
  return { issues, score, stageCount, runCount }
}

const BAD_SAMPLE_DOCKERFILE = `FROM node:latest
WORKDIR /app
ENV API_SECRET=sk-live-hardcoded-12345
ADD package.json .
RUN apt-get update && apt-get install -y curl
RUN npm install
COPY . .
CMD node dist/index.js`

const COPY: Record<
  LocaleId,
  {
    tabBuilder: string
    tabLinter: string
    builderTitle: string
    stackLabel: string
    portLabel: string
    cmdLabel: string
    optNonRoot: string
    optHealthcheck: string
    optCache: string
    optLabels: string
    outputTitle: string
    downloadBtn: string
    sendToLinter: string
    linterInputTitle: string
    loadBadSample: string
    findingsTitle: string
    noIssues: string
    statScore: string
    statStages: string
    statRuns: string
    statIssues: string
    linePrefix: string
  }
> = {
  en: {
    tabBuilder: 'Multi-Stage Builder',
    tabLinter: 'Dockerfile Security & Size Linter',
    builderTitle: 'Production Multi-Stage Template Options',
    stackLabel: 'Runtime Stack',
    portLabel: 'Exposed Port',
    cmdLabel: 'Custom CMD / ENTRYPOINT (optional)',
    optNonRoot: 'Drop privileges to non-root USER',
    optHealthcheck: 'Include HEALTHCHECK probe',
    optCache: 'Enable BuildKit --mount=type=cache',
    optLabels: 'Add OCI image labels',
    outputTitle: 'Generated Dockerfile',
    downloadBtn: 'Download Dockerfile',
    sendToLinter: 'Audit in Linter',
    linterInputTitle: 'Dockerfile Source to Audit',
    loadBadSample: 'Load Anti-Pattern Sample',
    findingsTitle: 'Audit Findings (12 Rules)',
    noIssues: 'Clean bill of health! Zero security or image-bloat issues found.',
    statScore: 'Audit Score',
    statStages: 'Build Stages',
    statRuns: 'RUN Layers',
    statIssues: 'Findings',
    linePrefix: 'Line',
  },
  'zh-CN': {
    tabBuilder: '多阶段模板生成',
    tabLinter: 'Dockerfile 安全与体积审计',
    builderTitle: '生产级多阶段构建配置',
    stackLabel: '技术栈模板',
    portLabel: '暴露端口 (EXPOSE)',
    cmdLabel: '自定义启动命令 CMD / ENTRYPOINT（可选）',
    optNonRoot: '切换到非 root 低权限用户运行',
    optHealthcheck: '添加 HEALTHCHECK 健康检查',
    optCache: '启用 BuildKit --mount=type=cache 缓存挂载',
    optLabels: '添加 OCI 标准元数据标签',
    outputTitle: '生成的 Dockerfile',
    downloadBtn: '下载 Dockerfile',
    sendToLinter: '送入审计器检查',
    linterInputTitle: '待审计的 Dockerfile 源码',
    loadBadSample: '加载反模式示例',
    findingsTitle: '安全与镜像精简诊断（12 条规则）',
    noIssues: '未发现任何安全隐患或镜像膨胀问题，符合容器最佳实践！',
    statScore: '健康评分',
    statStages: '构建阶段数',
    statRuns: 'RUN 层数',
    statIssues: '诊断条数',
    linePrefix: '第',
  },
  ja: {
    tabBuilder: 'マルチステージ生成',
    tabLinter: 'Dockerfile セキュリティ監査',
    builderTitle: '本番向けマルチステージ設定',
    stackLabel: 'ランタイムスタック',
    portLabel: '公開ポート (EXPOSE)',
    cmdLabel: 'カスタム CMD / ENTRYPOINT（任意）',
    optNonRoot: '非 root ユーザーで実行',
    optHealthcheck: 'HEALTHCHECK プローブを追加',
    optCache: 'BuildKit キャッシュマウントを有効化',
    optLabels: 'OCI メタデータラベルを追加',
    outputTitle: '生成された Dockerfile',
    downloadBtn: 'Dockerfile 保存',
    sendToLinter: 'Linter で監査',
    linterInputTitle: '監査対象の Dockerfile',
    loadBadSample: 'アンチパターン例を読込',
    findingsTitle: '監査レポート（12 ルール）',
    noIssues: 'セキュリティやレイヤー肥大化の問題は検出されませんでした。',
    statScore: '監査スコア',
    statStages: 'ビルドステージ',
    statRuns: 'RUN レイヤー',
    statIssues: '検出件数',
    linePrefix: '行',
  },
}

export function DockerfileBuilderLinterTool() {
  const copy = useLocalizedCopy(COPY)
  const [tab, setTab] = useState<'builder' | 'linter'>('builder')
  const [cfg, setCfg] = useState<BuilderConfig>({
    stack: 'node-pnpm',
    port: '3000',
    nonRoot: true,
    healthcheck: true,
    cacheMount: true,
    ociLabels: false,
    entrypointCmd: '',
  })
  const [lintSource, setLintSource] = useState('')

  const generated = useMemo(() => buildDockerfile(cfg), [cfg])
  const activeSource = tab === 'builder' ? generated : lintSource
  const isLinterEmpty = tab === 'linter' && !lintSource.trim()
  const audit = useMemo(() => lintDockerfile(activeSource), [activeSource])

  const handleDownload = () => {
    const blob = new Blob([generated], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'Dockerfile'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label={copy.statScore} value={isLinterEmpty ? '—' : `${audit.score}/100`} />
        <StatTile label={copy.statStages} value={audit.stageCount} />
        <StatTile label={copy.statRuns} value={audit.runCount} />
        <StatTile label={copy.statIssues} value={audit.issues.length} />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <ToolButton variant={tab === 'builder' ? 'primary' : 'secondary'} onClick={() => setTab('builder')}>
          <Layers className="h-3.5 w-3.5" />
          {copy.tabBuilder}
        </ToolButton>
        <ToolButton variant={tab === 'linter' ? 'primary' : 'secondary'} onClick={() => setTab('linter')}>
          <ShieldAlert className="h-3.5 w-3.5" />
          {copy.tabLinter}
        </ToolButton>
      </div>

      {tab === 'builder' ? (
        <div className="grid gap-4 lg:grid-cols-5">
          <ToolPanel title={copy.builderTitle} className="lg:col-span-2">
            <div className="space-y-3.5">
              <ToolField label={copy.stackLabel}>
                <ToolSelect
                  value={cfg.stack}
                  onChange={(e) => {
                    const stack = e.target.value as StackTemplate
                    const defaultPorts: Record<StackTemplate, string> = {
                      'node-pnpm': '3000',
                      'python-fastapi': '8000',
                      'go-static': '8080',
                      'rust-distroless': '8080',
                      'static-nginx': '8080',
                    }
                    setCfg((p) => ({ ...p, stack, port: defaultPorts[stack], entrypointCmd: '' }))
                  }}
                  className="w-full"
                >
                  <option value="node-pnpm">Node.js 22 + pnpm (Alpine Multi-Stage)</option>
                  <option value="python-fastapi">Python 3.12 + FastAPI (venv Slim)</option>
                  <option value="go-static">Go 1.23 Static Binary (Distroless)</option>
                  <option value="rust-distroless">Rust 1.83 Release (Distroless CC)</option>
                  <option value="static-nginx">SPA Static Bundle + Unprivileged Nginx</option>
                </ToolSelect>
              </ToolField>

              <ToolField label={copy.portLabel}>
                <ToolInput
                  value={cfg.port}
                  onChange={(e) => setCfg((p) => ({ ...p, port: e.target.value }))}
                  className="w-full pt-mono"
                />
              </ToolField>

              <ToolField label={copy.cmdLabel}>
                <ToolInput
                  value={cfg.entrypointCmd}
                  onChange={(e) => setCfg((p) => ({ ...p, entrypointCmd: e.target.value }))}
                  placeholder='["node", "dist/server.js"]'
                  className="w-full pt-mono text-xs"
                />
              </ToolField>

              <div className="space-y-2.5 border-t border-[var(--pt-border-subtle)] pt-3">
                <ToolToggle
                  checked={cfg.nonRoot}
                  onChange={(v) => setCfg((p) => ({ ...p, nonRoot: v }))}
                  label={copy.optNonRoot}
                />
                <ToolToggle
                  checked={cfg.healthcheck}
                  onChange={(v) => setCfg((p) => ({ ...p, healthcheck: v }))}
                  label={copy.optHealthcheck}
                />
                <ToolToggle
                  checked={cfg.cacheMount}
                  onChange={(v) => setCfg((p) => ({ ...p, cacheMount: v }))}
                  label={copy.optCache}
                />
                <ToolToggle
                  checked={cfg.ociLabels}
                  onChange={(v) => setCfg((p) => ({ ...p, ociLabels: v }))}
                  label={copy.optLabels}
                />
              </div>
            </div>
          </ToolPanel>

          <ToolPanel
            title={copy.outputTitle}
            className="lg:col-span-3"
            actions={
              <div className="flex flex-wrap items-center gap-1.5">
                <ToolButton
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setLintSource(generated)
                    setTab('linter')
                  }}
                >
                  <Wrench className="h-3.5 w-3.5" />
                  {copy.sendToLinter}
                </ToolButton>
                <CopyButton value={generated} />
                <ToolButton size="sm" variant="primary" onClick={handleDownload}>
                  <Download className="h-3.5 w-3.5" />
                  {copy.downloadBtn}
                </ToolButton>
              </div>
            }
          >
            <CodeOutput value={generated} copyable={false} className="max-h-[420px] overflow-auto break-normal" />
          </ToolPanel>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <ToolPanel
            title={copy.linterInputTitle}
            actions={
              <ToolButton size="sm" variant="secondary" onClick={() => setLintSource(BAD_SAMPLE_DOCKERFILE)}>
                <AlertTriangle className="h-3.5 w-3.5" />
                {copy.loadBadSample}
              </ToolButton>
            }
          >
            <ToolTextarea
              rows={14}
              value={lintSource}
              onChange={(e) => setLintSource(e.target.value)}
              placeholder={BAD_SAMPLE_DOCKERFILE}
              className="w-full pt-mono text-xs leading-relaxed"
            />
          </ToolPanel>

          <ToolPanel
            title={copy.findingsTitle}
            actions={
              !isLinterEmpty ? (
                <ToolBadge tone={audit.score >= 85 ? 'success' : audit.score >= 60 ? 'accent' : 'danger'}>
                  {audit.score >= 85 ? <ShieldCheck className="h-3 w-3" /> : <AlertTriangle className="h-3 w-3" />}
                  {audit.score} / 100
                </ToolBadge>
              ) : undefined
            }
          >
            {isLinterEmpty ? null : audit.issues.length === 0 ? (
              <div className="flex items-center gap-2 py-8 text-xs text-[var(--pt-success)]">
                <CheckCircle2 className="h-5 w-5 shrink-0" />
                <span>{copy.noIssues}</span>
              </div>
            ) : (
              <div className="max-h-[340px] space-y-2 overflow-auto pr-1 text-xs">
                {audit.issues.map((issue, idx) => (
                  <div
                    key={`${issue.ruleId}-${idx}`}
                    className="rounded-[var(--pt-radius-input)] border border-[var(--pt-border)] bg-[var(--pt-surface-alt)] p-3"
                  >
                    <div className="mb-1 flex flex-wrap items-center gap-1.5">
                      <ToolBadge
                        tone={
                          issue.severity === 'error'
                            ? 'danger'
                            : issue.severity === 'warn'
                              ? 'accent'
                              : 'neutral'
                        }
                      >
                        {issue.ruleId} · {issue.severity.toUpperCase()}
                      </ToolBadge>
                      {issue.line && (
                        <span className="pt-mono text-xs text-[var(--pt-ink-muted)]">
                          {copy.linePrefix} {issue.line}
                        </span>
                      )}
                    </div>
                    <div className="font-medium text-[var(--pt-ink)]">{issue.message}</div>
                    <div className="mt-1 text-xs text-[var(--pt-ink-muted)]">→ {issue.fix}</div>
                  </div>
                ))}
              </div>
            )}
          </ToolPanel>
        </div>
      )}
    </div>
  )
}
