import {
  AlertTriangle,
  CheckCircle2,
  Download,
  ShieldCheck,
  Sparkles,
  TerminalSquare,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  CodeOutput,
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

type PresetKey = 'node' | 'go' | 'python' | 'backup-timer' | 'worker'
type ServiceType = 'simple' | 'exec' | 'notify' | 'oneshot' | 'forking'
type RestartPolicy = 'on-failure' | 'always' | 'on-abnormal' | 'no'
type ProtectSystemMode = 'off' | 'true' | 'full' | 'strict'

interface ServiceConfig {
  unitName: string
  description: string
  after: string
  wants: string
  type: ServiceType
  user: string
  group: string
  workingDir: string
  execStart: string
  execReload: string
  restart: RestartPolicy
  restartSec: string
  envFile: string
  envVars: string
  memoryMax: string
  cpuQuota: string
  limitNoFile: string
  syslogIdentifier: string
  wantedBy: string
  // Hardening
  noNewPrivileges: boolean
  privateTmp: boolean
  protectSystem: ProtectSystemMode
  protectHome: boolean
  protectKernel: boolean
  restrictSuid: boolean
  lockPersonality: boolean
  readWritePaths: string
  // Timer
  enableTimer: boolean
  onCalendar: string
  persistent: boolean
  randomizedDelaySec: string
}

const PRESETS: Record<PresetKey, ServiceConfig> = {
  node: {
    unitName: 'panetool-api',
    description: 'PaneTool Node.js Production API Server',
    after: 'network-online.target',
    wants: 'network-online.target',
    type: 'simple',
    user: 'appuser',
    group: 'appuser',
    workingDir: '/srv/panetool',
    execStart: '/usr/bin/node /srv/panetool/server.mjs',
    execReload: '/bin/kill -HUP $MAINPID',
    restart: 'on-failure',
    restartSec: '5',
    envFile: '/etc/panetool/api.env',
    envVars: 'NODE_ENV=production\nPORT=3000',
    memoryMax: '1G',
    cpuQuota: '150%',
    limitNoFile: '65536',
    syslogIdentifier: 'panetool-api',
    wantedBy: 'multi-user.target',
    noNewPrivileges: true,
    privateTmp: true,
    protectSystem: 'strict',
    protectHome: true,
    protectKernel: true,
    restrictSuid: true,
    lockPersonality: true,
    readWritePaths: '/srv/panetool/data',
    enableTimer: false,
    onCalendar: 'daily',
    persistent: true,
    randomizedDelaySec: '5m',
  },
  go: {
    unitName: 'edge-gateway',
    description: 'Go Static Binary HTTP Gateway',
    after: 'network-online.target',
    wants: 'network-online.target',
    type: 'simple',
    user: 'gateway',
    group: 'gateway',
    workingDir: '/opt/edge-gateway',
    execStart: '/usr/local/bin/edge-gateway --config /etc/edge-gateway/config.yaml',
    execReload: '/bin/kill -HUP $MAINPID',
    restart: 'always',
    restartSec: '3',
    envFile: '',
    envVars: 'GOMAXPROCS=2\nLOG_LEVEL=info',
    memoryMax: '512M',
    cpuQuota: '200%',
    limitNoFile: '131072',
    syslogIdentifier: 'edge-gateway',
    wantedBy: 'multi-user.target',
    noNewPrivileges: true,
    privateTmp: true,
    protectSystem: 'strict',
    protectHome: true,
    protectKernel: true,
    restrictSuid: true,
    lockPersonality: true,
    readWritePaths: '/var/lib/edge-gateway',
    enableTimer: false,
    onCalendar: 'hourly',
    persistent: true,
    randomizedDelaySec: '1m',
  },
  python: {
    unitName: 'fastapi-app',
    description: 'FastAPI Uvicorn ASGI Service',
    after: 'network-online.target postgresql.service',
    wants: 'network-online.target',
    type: 'simple',
    user: 'www-data',
    group: 'www-data',
    workingDir: '/srv/fastapi-app',
    execStart: '/srv/fastapi-app/.venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000 --workers 2',
    execReload: '',
    restart: 'on-failure',
    restartSec: '5',
    envFile: '/srv/fastapi-app/.env',
    envVars: 'PYTHONUNBUFFERED=1',
    memoryMax: '2G',
    cpuQuota: '200%',
    limitNoFile: '32768',
    syslogIdentifier: 'fastapi-app',
    wantedBy: 'multi-user.target',
    noNewPrivileges: true,
    privateTmp: true,
    protectSystem: 'full',
    protectHome: true,
    protectKernel: true,
    restrictSuid: true,
    lockPersonality: false,
    readWritePaths: '/srv/fastapi-app/uploads',
    enableTimer: false,
    onCalendar: 'daily',
    persistent: true,
    randomizedDelaySec: '5m',
  },
  'backup-timer': {
    unitName: 'pg-nightly-backup',
    description: 'Nightly PostgreSQL Compressed Backup Job',
    after: 'network-online.target postgresql.service',
    wants: 'network-online.target',
    type: 'oneshot',
    user: 'postgres',
    group: 'postgres',
    workingDir: '/var/backups/postgres',
    execStart: '/usr/local/bin/backup-postgres.sh',
    execReload: '',
    restart: 'no',
    restartSec: '',
    envFile: '/etc/default/pg-backup',
    envVars: 'RETENTION_DAYS=14',
    memoryMax: '1G',
    cpuQuota: '100%',
    limitNoFile: '16384',
    syslogIdentifier: 'pg-nightly-backup',
    wantedBy: 'multi-user.target',
    noNewPrivileges: true,
    privateTmp: true,
    protectSystem: 'strict',
    protectHome: true,
    protectKernel: true,
    restrictSuid: true,
    lockPersonality: true,
    readWritePaths: '/var/backups/postgres',
    enableTimer: true,
    onCalendar: '*-*-* 03:15:00',
    persistent: true,
    randomizedDelaySec: '10m',
  },
  worker: {
    unitName: 'queue-worker',
    description: 'Background Job Queue Consumer',
    after: 'network-online.target redis-server.service',
    wants: 'network-online.target',
    type: 'notify',
    user: 'worker',
    group: 'worker',
    workingDir: '/srv/worker',
    execStart: '/usr/bin/node /srv/worker/dist/consumer.js',
    execReload: '',
    restart: 'on-failure',
    restartSec: '10',
    envFile: '/etc/worker/worker.env',
    envVars: 'CONCURRENCY=4',
    memoryMax: '1536M',
    cpuQuota: '150%',
    limitNoFile: '32768',
    syslogIdentifier: 'queue-worker',
    wantedBy: 'multi-user.target',
    noNewPrivileges: true,
    privateTmp: true,
    protectSystem: 'strict',
    protectHome: true,
    protectKernel: true,
    restrictSuid: true,
    lockPersonality: true,
    readWritePaths: '/var/tmp/worker-cache',
    enableTimer: false,
    onCalendar: 'daily',
    persistent: true,
    randomizedDelaySec: '2m',
  },
}

const CALENDAR_PRESETS = [
  { label: 'Every 5 minutes', value: '*:0/5' },
  { label: 'Every 15 minutes', value: '*:0/15' },
  { label: 'Hourly', value: 'hourly' },
  { label: 'Daily at 03:15', value: '*-*-* 03:15:00' },
  { label: 'Weekdays at 09:00', value: 'Mon..Fri *-*-* 09:00:00' },
  { label: 'Weekly (Sun 04:00)', value: 'Sun *-*-* 04:00:00' },
  { label: 'Monthly (1st 02:00)', value: '*-*-01 02:00:00' },
]

function sanitizeUnitName(raw: string): string {
  const clean = raw
    .trim()
    .replace(/\.(service|timer)$/i, '')
    .replace(/[^a-zA-Z0-9@_.-]/g, '-')
  return clean || 'my-app'
}

function buildServiceFile(cfg: ServiceConfig): string {
  const lines: string[] = ['[Unit]']
  if (cfg.description.trim()) lines.push(`Description=${cfg.description.trim()}`)
  if (cfg.after.trim()) lines.push(`After=${cfg.after.trim()}`)
  if (cfg.wants.trim()) lines.push(`Wants=${cfg.wants.trim()}`)

  lines.push('', '[Service]')
  lines.push(`Type=${cfg.type}`)
  if (cfg.user.trim()) lines.push(`User=${cfg.user.trim()}`)
  if (cfg.group.trim()) lines.push(`Group=${cfg.group.trim()}`)
  if (cfg.workingDir.trim()) lines.push(`WorkingDirectory=${cfg.workingDir.trim()}`)
  if (cfg.execStart.trim()) lines.push(`ExecStart=${cfg.execStart.trim()}`)
  if (cfg.execReload.trim()) lines.push(`ExecReload=${cfg.execReload.trim()}`)

  if (cfg.type !== 'oneshot') {
    lines.push(`Restart=${cfg.restart}`)
    if (cfg.restart !== 'no' && cfg.restartSec.trim()) {
      lines.push(`RestartSec=${cfg.restartSec.trim()}`)
    }
  }

  if (cfg.envFile.trim()) {
    lines.push(`EnvironmentFile=-${cfg.envFile.trim().replace(/^-/, '')}`)
  }
  const envLines = cfg.envVars
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'))
  for (const env of envLines) {
    const escapedEnv = env
      .replaceAll('\\', '\\\\')
      .replaceAll('"', '\\"')
      .replaceAll('%', '%%')
    lines.push(`Environment="${escapedEnv}"`)
  }

  if (cfg.memoryMax.trim()) lines.push(`MemoryMax=${cfg.memoryMax.trim()}`)
  if (cfg.cpuQuota.trim()) lines.push(`CPUQuota=${cfg.cpuQuota.trim()}`)
  if (cfg.limitNoFile.trim()) lines.push(`LimitNOFILE=${cfg.limitNoFile.trim()}`)

  lines.push('StandardOutput=journal')
  lines.push('StandardError=journal')
  if (cfg.syslogIdentifier.trim()) {
    lines.push(`SyslogIdentifier=${cfg.syslogIdentifier.trim()}`)
  }

  // Security Hardening Directives
  const hardening: string[] = []
  if (cfg.noNewPrivileges) hardening.push('NoNewPrivileges=true')
  if (cfg.privateTmp) hardening.push('PrivateTmp=true')
  if (cfg.protectSystem !== 'off') hardening.push(`ProtectSystem=${cfg.protectSystem}`)
  if (cfg.protectHome) hardening.push('ProtectHome=true')
  if (cfg.protectKernel) {
    hardening.push('ProtectKernelTunables=true')
    hardening.push('ProtectKernelModules=true')
    hardening.push('ProtectControlGroups=true')
  }
  if (cfg.restrictSuid) hardening.push('RestrictSUIDSGID=true')
  if (cfg.lockPersonality) hardening.push('LockPersonality=true')
  if (cfg.protectSystem === 'strict' && cfg.readWritePaths.trim()) {
    hardening.push(`ReadWritePaths=${cfg.readWritePaths.trim()}`)
  }
  if (hardening.length > 0) {
    lines.push('', '# Security Hardening', ...hardening)
  }

  if (!cfg.enableTimer && cfg.wantedBy.trim()) {
    lines.push('', '[Install]', `WantedBy=${cfg.wantedBy.trim()}`)
  }

  return `${lines.join('\n')}\n`
}

function buildTimerFile(cfg: ServiceConfig): string {
  const name = sanitizeUnitName(cfg.unitName)
  const lines = [
    '[Unit]',
    `Description=Timer for ${cfg.description.trim() || name}`,
    '',
    '[Timer]',
    `OnCalendar=${cfg.onCalendar.trim() || 'daily'}`,
    `Persistent=${cfg.persistent ? 'true' : 'false'}`,
  ]
  if (cfg.randomizedDelaySec.trim()) {
    lines.push(`RandomizedDelaySec=${cfg.randomizedDelaySec.trim()}`)
  }
  lines.push(`Unit=${name}.service`, '', '[Install]', 'WantedBy=timers.target', '')
  return lines.join('\n')
}

function evaluateAudit(cfg: ServiceConfig): { score: number; warnings: string[] } {
  let score = 0
  const warnings: string[] = []

  const isRoot = !cfg.user.trim() || cfg.user.trim() === 'root'
  if (!isRoot) score += 20
  else warnings.push('Service runs as root — set a dedicated non-privileged User/Group.')

  if (cfg.noNewPrivileges) score += 15
  if (cfg.privateTmp) score += 10
  if (cfg.protectSystem === 'strict') score += 20
  else if (cfg.protectSystem === 'full') score += 14
  else if (cfg.protectSystem === 'true') score += 8
  else warnings.push('ProtectSystem is off — consider "full" or "strict" with ReadWritePaths.')

  if (cfg.protectHome) score += 10
  if (cfg.protectKernel) score += 10
  if (cfg.restrictSuid) score += 5
  if (cfg.lockPersonality) score += 5
  if (cfg.memoryMax.trim() || cfg.cpuQuota.trim()) score += 5
  else warnings.push('No MemoryMax or CPUQuota limit set — runaway memory could trigger OOM.')

  if (!cfg.execStart.trim()) {
    warnings.push('ExecStart is required — systemd rejects a .service unit without ExecStart=.')
  } else if (!cfg.execStart.trim().startsWith('/')) {
    warnings.push('ExecStart should use an absolute executable path (starting with /).')
  }
  if (cfg.type === 'oneshot' && cfg.restart !== 'no') {
    warnings.push('Type=oneshot services usually pair with Restart=no (handled automatically in output).')
  }
  if (cfg.protectSystem === 'strict' && !cfg.readWritePaths.trim()) {
    warnings.push('ProtectSystem=strict mounts the filesystem read-only; add ReadWritePaths if your app writes files.')
  }

  return { score: Math.min(100, score), warnings }
}

function downloadText(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1500)
}

interface CopyBundle {
  presetsTitle: string
  presetsEyebrow: string
  presetNames: Record<PresetKey, string>
  statUnit: string
  statHardening: string
  statMode: string
  statWarnings: string
  coreTitle: string
  coreEyebrow: string
  unitNameLabel: string
  descLabel: string
  typeLabel: string
  userLabel: string
  groupLabel: string
  workDirLabel: string
  execStartLabel: string
  execReloadLabel: string
  afterLabel: string
  restartLabel: string
  restartSecLabel: string
  envFileLabel: string
  envVarsLabel: string
  syslogIdentifierLabel: string
  limitsTitle: string
  limitsEyebrow: string
  hardeningTitle: string
  hardeningEyebrow: string
  protectSystemLabel: string
  readWriteLabel: string
  timerTitle: string
  timerEyebrow: string
  enableTimerLabel: string
  calendarPresetLabel: string
  onCalendarLabel: string
  randomDelayLabel: string
  persistentLabel: string
  auditTitle: string
  auditPassed: string
  serviceOutTitle: string
  timerOutTitle: string
  deployTitle: string
  deployEyebrow: string
  downloadBtn: string
}

const COPY: Record<LocaleId, CopyBundle> = {
  en: {
    presetsTitle: 'Production Stack Presets',
    presetsEyebrow: 'ONE-CLICK SYSTEMD UNIT TEMPLATES',
    presetNames: {
      node: 'Node.js API Server',
      go: 'Go / Rust Binary',
      python: 'Python FastAPI / Uvicorn',
      'backup-timer': 'Nightly Backup + .timer',
      worker: 'Queue Worker (notify)',
    },
    statUnit: 'Target Unit',
    statHardening: 'Hardening Score',
    statMode: 'Execution Mode',
    statWarnings: 'Audit Warnings',
    coreTitle: '[Unit] & [Service] Configuration',
    coreEyebrow: 'EXECUTABLE, USER, RESTART POLICY & ENVIRONMENT',
    unitNameLabel: 'Unit Name',
    descLabel: 'Description',
    typeLabel: 'Service Type',
    userLabel: 'User',
    groupLabel: 'Group',
    workDirLabel: 'WorkingDirectory',
    execStartLabel: 'ExecStart (Absolute Path)',
    execReloadLabel: 'ExecReload (Optional)',
    afterLabel: 'After= Dependencies',
    restartLabel: 'Restart Policy',
    restartSecLabel: 'RestartSec',
    envFileLabel: 'EnvironmentFile (Optional)',
    envVarsLabel: 'Inline Environment (KEY=VALUE per line)',
    syslogIdentifierLabel: 'SyslogIdentifier (journald)',
    limitsTitle: 'Resource Limits (cgroups v2)',
    limitsEyebrow: 'PROTECT HOST MEMORY, CPU & OPEN FILE DESCRIPTORS',
    hardeningTitle: 'Security Sandbox & Hardening',
    hardeningEyebrow: 'ALIGNED WITH SYSTEMD-ANALYZE SECURITY',
    protectSystemLabel: 'ProtectSystem',
    readWriteLabel: 'ReadWritePaths (when strict)',
    timerTitle: 'Paired .timer Schedule Unit (Cron Replacement)',
    timerEyebrow: 'CALENDAR EVENTS · PERSISTENT CATCH-UP · JITTER',
    enableTimerLabel: 'Generate Paired .timer Unit',
    calendarPresetLabel: 'Schedule Preset',
    onCalendarLabel: 'OnCalendar=',
    randomDelayLabel: 'RandomizedDelaySec',
    persistentLabel: 'Persistent=true (Run missed jobs after boot)',
    auditTitle: 'Configuration Audit',
    auditPassed: 'No issues detected — unit follows systemd production best practices.',
    serviceOutTitle: 'Generated .service File',
    timerOutTitle: 'Generated .timer File',
    deployTitle: 'Deploy, Verify & Journalctl Commands',
    deployEyebrow: 'READY-TO-RUN SHELL COMMANDS FOR UBUNTU / DEBIAN / RHEL / ARCH',
    downloadBtn: 'Download',
  },
  'zh-CN': {
    presetsTitle: '常用生产技术栈预设',
    presetsEyebrow: '一键加载最佳实践 Systemd 模板',
    presetNames: {
      node: 'Node.js API 服务',
      go: 'Go / Rust 单文件服务',
      python: 'Python FastAPI / Uvicorn',
      'backup-timer': '定时备份 (.service + .timer)',
      worker: '后台队列 Worker (notify)',
    },
    statUnit: '目标单元',
    statHardening: '安全加固评分',
    statMode: '运行模式',
    statWarnings: '审计提醒',
    coreTitle: '[Unit] 与 [Service] 核心配置',
    coreEyebrow: '启动命令、运行用户、自动重启策略与环境变量',
    unitNameLabel: '服务单元名称',
    descLabel: '服务描述 (Description)',
    typeLabel: '服务类型 (Type)',
    userLabel: '运行用户 (User)',
    groupLabel: '运行用户组 (Group)',
    workDirLabel: '工作目录 (WorkingDirectory)',
    execStartLabel: '启动命令 (ExecStart 需绝对路径)',
    execReloadLabel: '热重载命令 (ExecReload 可选)',
    afterLabel: '启动依赖 (After=)',
    restartLabel: '故障重启策略 (Restart)',
    restartSecLabel: '重启等待秒数 (RestartSec)',
    envFileLabel: '环境变量文件 (EnvironmentFile)',
    envVarsLabel: '内联环境变量（每行一个 KEY=VALUE）',
    syslogIdentifierLabel: '日志标识 (SyslogIdentifier)',
    limitsTitle: '资源配额限制 (cgroups v2)',
    limitsEyebrow: '限制内存上限、CPU 配额与最大文件句柄数',
    hardeningTitle: '安全沙箱与权限收敛加固',
    hardeningEyebrow: '对标 systemd-analyze security 安全审计标准',
    protectSystemLabel: '系统目录只读保护 (ProtectSystem)',
    readWriteLabel: '允许写入的白名单路径 (ReadWritePaths)',
    timerTitle: '配套 .timer 定时任务单元（替代 Crontab）',
    timerEyebrow: '支持日历表达式、关机补跑与随机抖动防雪崩',
    enableTimerLabel: '同时生成配套 .timer 定时器单元',
    calendarPresetLabel: '常用定时预设',
    onCalendarLabel: '日历触发规则 (OnCalendar=)',
    randomDelayLabel: '随机延迟抖动 (RandomizedDelaySec)',
    persistentLabel: 'Persistent=true（停机错过时开机自动补跑）',
    auditTitle: '配置安全与规范审计',
    auditPassed: '未发现明显隐患 — 当前配置符合 Linux Systemd 生产最佳实践。',
    serviceOutTitle: '生成的 .service 文件',
    timerOutTitle: '生成的 .timer 文件',
    deployTitle: '一键部署、校验与日志排查命令',
    deployEyebrow: '适用于 Ubuntu / Debian / Rocky / Arch Linux 服务器',
    downloadBtn: '下载文件',
  },
  ja: {
    presetsTitle: '本番スタックプリセット',
    presetsEyebrow: 'ワンクリック Systemd ユニットテンプレート',
    presetNames: {
      node: 'Node.js API サーバー',
      go: 'Go / Rust バイナリ',
      python: 'Python FastAPI / Uvicorn',
      'backup-timer': '夜間バックアップ + .timer',
      worker: 'キューワーカー (notify)',
    },
    statUnit: 'ユニット名',
    statHardening: 'セキュリティ評価',
    statMode: '実行モード',
    statWarnings: '監査アラート',
    coreTitle: '[Unit] & [Service] 基本設定',
    coreEyebrow: '実行コマンド・ユーザー・再起動ポリシー・環境変数',
    unitNameLabel: 'ユニット名',
    descLabel: '説明 (Description)',
    typeLabel: 'タイプ (Type)',
    userLabel: '実行ユーザー (User)',
    groupLabel: 'グループ (Group)',
    workDirLabel: '作業ディレクトリ',
    execStartLabel: '起動コマンド (絶対パス)',
    execReloadLabel: 'リロードコマンド (任意)',
    afterLabel: '起動順序 (After=)',
    restartLabel: '再起動ポリシー',
    restartSecLabel: '再起動待機 (秒)',
    envFileLabel: '環境変数ファイル',
    envVarsLabel: 'インライン環境変数 (1行1件 KEY=VALUE)',
    syslogIdentifierLabel: 'SyslogIdentifier (journald)',
    limitsTitle: 'リソース制限 (cgroups v2)',
    limitsEyebrow: 'メモリ上限・CPU クォータ・ファイル記述子上限',
    hardeningTitle: 'セキュリティサンドボックス強化',
    hardeningEyebrow: 'systemd-analyze security 準拠のハードニング設定',
    protectSystemLabel: 'ProtectSystem',
    readWriteLabel: '書き込み許可パス (ReadWritePaths)',
    timerTitle: '連携 .timer スケジュールユニット (cron 代替)',
    timerEyebrow: 'OnCalendar 指定・停止中ジョブ補完・ランダム遅延',
    enableTimerLabel: '連携 .timer ユニットを生成',
    calendarPresetLabel: 'スケジュールプリセット',
    onCalendarLabel: 'OnCalendar=',
    randomDelayLabel: 'RandomizedDelaySec',
    persistentLabel: 'Persistent=true（停止中に逃した実行を起動後に補完）',
    auditTitle: '設定監査チェック',
    auditPassed: '問題は検出されませんでした — 本番運用のベストプラクティスに沿っています。',
    serviceOutTitle: '生成された .service ファイル',
    timerOutTitle: '生成された .timer ファイル',
    deployTitle: 'デプロイ・検証・journalctl ログ確認コマンド',
    deployEyebrow: 'Ubuntu / Debian / RHEL / Arch Linux そのまま実行可能',
    downloadBtn: '保存',
  },
}

export function SystemdServiceBuilderTool() {
  const copy = useLocalizedCopy(COPY)
  const [cfg, setCfg] = useState<ServiceConfig>(() => ({ ...PRESETS.node }))
  const [syslogEdited, setSyslogEdited] = useState(false)

  const update = <K extends keyof ServiceConfig>(key: K, value: ServiceConfig[K]) => {
    setCfg((prev) => ({ ...prev, [key]: value }))
  }

  const unitSlug = useMemo(() => sanitizeUnitName(cfg.unitName), [cfg.unitName])
  const serviceText = useMemo(() => buildServiceFile(cfg), [cfg])
  const timerText = useMemo(() => (cfg.enableTimer ? buildTimerFile(cfg) : ''), [cfg])
  const audit = useMemo(() => evaluateAudit(cfg), [cfg])

  const deployCommands = useMemo(() => {
    const lines = [
      `# 1. Install unit file`,
      `sudo tee /etc/systemd/system/${unitSlug}.service > /dev/null <<'EOF'`,
      serviceText.trimEnd(),
      `EOF`,
    ]
    if (cfg.enableTimer) {
      lines.push(
        ``,
        `# 2. Install paired timer file`,
        `sudo tee /etc/systemd/system/${unitSlug}.timer > /dev/null <<'EOF'`,
        timerText.trimEnd(),
        `EOF`,
      )
    }
    const targetUnit = cfg.enableTimer ? `${unitSlug}.timer` : `${unitSlug}.service`
    lines.push(
      ``,
      `# Validate, reload & enable`,
      `sudo systemd-analyze verify /etc/systemd/system/${unitSlug}.service`,
      `sudo systemctl daemon-reload`,
      `sudo systemctl enable --now ${targetUnit}`,
      `sudo systemctl status ${targetUnit}`,
      `sudo systemd-analyze security ${unitSlug}.service`,
      `journalctl -u ${unitSlug}.service -n 100 -f`,
    )
    return lines.join('\n')
  }, [cfg.enableTimer, serviceText, timerText, unitSlug])

  return (
    <div className="space-y-4">
      <ToolPanel title={copy.presetsTitle} eyebrow={copy.presetsEyebrow}>
        <div className="flex flex-wrap gap-2">
          {(['node', 'go', 'python', 'backup-timer', 'worker'] as PresetKey[]).map((key) => (
            <ToolButton
              key={key}
              variant="secondary"
              size="sm"
              onClick={() => {
                setCfg({ ...PRESETS[key] })
                setSyslogEdited(false)
              }}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{copy.presetNames[key]}</span>
            </ToolButton>
          ))}
        </div>
      </ToolPanel>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label={copy.statUnit} value={`${unitSlug}.service`} />
        <StatTile
          label={copy.statHardening}
          value={`${audit.score} / 100`}
          sub={audit.score >= 80 ? 'Strong Sandbox' : audit.score >= 50 ? 'Moderate' : 'Exposed'}
        />
        <StatTile
          label={copy.statMode}
          value={cfg.enableTimer ? `${cfg.type} + timer` : cfg.type}
        />
        <StatTile label={copy.statWarnings} value={audit.warnings.length} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-4">
          <ToolPanel title={copy.coreTitle} eyebrow={copy.coreEyebrow}>
            <div className="grid gap-3 sm:grid-cols-2">
              <ToolField label={copy.unitNameLabel}>
                <ToolInput
                  value={cfg.unitName}
                  onChange={(e) => {
                    const nextName = e.target.value
                    setCfg((prev) => ({
                      ...prev,
                      unitName: nextName,
                      syslogIdentifier: syslogEdited
                        ? prev.syslogIdentifier
                        : sanitizeUnitName(nextName),
                    }))
                  }}
                />
              </ToolField>
              <ToolField label={copy.typeLabel}>
                <ToolSelect
                  value={cfg.type}
                  onChange={(e) => update('type', e.target.value as ServiceType)}
                >
                  <option value="simple">simple (default)</option>
                  <option value="exec">exec</option>
                  <option value="notify">notify (sd_notify)</option>
                  <option value="oneshot">oneshot (batch / timer)</option>
                  <option value="forking">forking (legacy daemon)</option>
                </ToolSelect>
              </ToolField>

              <ToolField label={copy.descLabel} className="sm:col-span-2">
                <ToolInput
                  value={cfg.description}
                  onChange={(e) => update('description', e.target.value)}
                />
              </ToolField>

              <ToolField label={copy.userLabel}>
                <ToolInput value={cfg.user} onChange={(e) => update('user', e.target.value)} />
              </ToolField>
              <ToolField label={copy.groupLabel}>
                <ToolInput value={cfg.group} onChange={(e) => update('group', e.target.value)} />
              </ToolField>

              <ToolField label={copy.workDirLabel} className="sm:col-span-2">
                <ToolInput
                  value={cfg.workingDir}
                  onChange={(e) => update('workingDir', e.target.value)}
                />
              </ToolField>

              <ToolField label={copy.execStartLabel} className="sm:col-span-2">
                <ToolInput
                  value={cfg.execStart}
                  onChange={(e) => update('execStart', e.target.value)}
                />
              </ToolField>

              <ToolField label={copy.execReloadLabel}>
                <ToolInput
                  value={cfg.execReload}
                  onChange={(e) => update('execReload', e.target.value)}
                />
              </ToolField>
              <ToolField label={copy.afterLabel}>
                <ToolInput value={cfg.after} onChange={(e) => update('after', e.target.value)} />
              </ToolField>

              <ToolField label={copy.restartLabel}>
                <ToolSelect
                  value={cfg.restart}
                  onChange={(e) => update('restart', e.target.value as RestartPolicy)}
                >
                  <option value="on-failure">on-failure (recommended)</option>
                  <option value="always">always</option>
                  <option value="on-abnormal">on-abnormal</option>
                  <option value="no">no</option>
                </ToolSelect>
              </ToolField>
              <ToolField label={copy.restartSecLabel}>
                <ToolInput
                  value={cfg.restartSec}
                  onChange={(e) => update('restartSec', e.target.value)}
                />
              </ToolField>

              <ToolField label={copy.envFileLabel} className="sm:col-span-2">
                <ToolInput
                  value={cfg.envFile}
                  onChange={(e) => update('envFile', e.target.value)}
                  placeholder="/etc/myapp/app.env"
                />
              </ToolField>

              <ToolField label={copy.envVarsLabel} className="sm:col-span-2">
                <ToolTextarea
                  rows={3}
                  value={cfg.envVars}
                  onChange={(e) => update('envVars', e.target.value)}
                  className="pt-mono text-xs"
                />
              </ToolField>

              <ToolField label={copy.syslogIdentifierLabel} className="sm:col-span-2">
                <ToolInput
                  value={cfg.syslogIdentifier}
                  onChange={(e) => {
                    setSyslogEdited(true)
                    update('syslogIdentifier', e.target.value)
                  }}
                  placeholder={unitSlug}
                />
              </ToolField>
            </div>
          </ToolPanel>

          <ToolPanel title={copy.limitsTitle} eyebrow={copy.limitsEyebrow}>
            <div className="grid gap-3 sm:grid-cols-3">
              <ToolField label="MemoryMax">
                <ToolInput
                  value={cfg.memoryMax}
                  onChange={(e) => update('memoryMax', e.target.value)}
                  placeholder="1G"
                />
              </ToolField>
              <ToolField label="CPUQuota">
                <ToolInput
                  value={cfg.cpuQuota}
                  onChange={(e) => update('cpuQuota', e.target.value)}
                  placeholder="150%"
                />
              </ToolField>
              <ToolField label="LimitNOFILE">
                <ToolInput
                  value={cfg.limitNoFile}
                  onChange={(e) => update('limitNoFile', e.target.value)}
                  placeholder="65536"
                />
              </ToolField>
            </div>
          </ToolPanel>

          <ToolPanel title={copy.hardeningTitle} eyebrow={copy.hardeningEyebrow}>
            <div className="grid gap-3 sm:grid-cols-2">
              <ToolField label={copy.protectSystemLabel}>
                <ToolSelect
                  value={cfg.protectSystem}
                  onChange={(e) => update('protectSystem', e.target.value as ProtectSystemMode)}
                >
                  <option value="strict">strict (read-only root)</option>
                  <option value="full">full (/usr, /boot, /etc)</option>
                  <option value="true">true (/usr, /boot)</option>
                  <option value="off">off</option>
                </ToolSelect>
              </ToolField>
              <ToolField label={copy.readWriteLabel}>
                <ToolInput
                  value={cfg.readWritePaths}
                  onChange={(e) => update('readWritePaths', e.target.value)}
                  disabled={cfg.protectSystem !== 'strict'}
                  placeholder="/var/lib/myapp"
                />
              </ToolField>
            </div>

            <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
              <ToolToggle
                checked={cfg.noNewPrivileges}
                onChange={(v) => update('noNewPrivileges', v)}
                label="NoNewPrivileges=true"
              />
              <ToolToggle
                checked={cfg.privateTmp}
                onChange={(v) => update('privateTmp', v)}
                label="PrivateTmp=true"
              />
              <ToolToggle
                checked={cfg.protectHome}
                onChange={(v) => update('protectHome', v)}
                label="ProtectHome=true"
              />
              <ToolToggle
                checked={cfg.protectKernel}
                onChange={(v) => update('protectKernel', v)}
                label="ProtectKernel* + ControlGroups"
              />
              <ToolToggle
                checked={cfg.restrictSuid}
                onChange={(v) => update('restrictSuid', v)}
                label="RestrictSUIDSGID=true"
              />
              <ToolToggle
                checked={cfg.lockPersonality}
                onChange={(v) => update('lockPersonality', v)}
                label="LockPersonality=true"
              />
            </div>
          </ToolPanel>

          <ToolPanel title={copy.timerTitle} eyebrow={copy.timerEyebrow}>
            <div className="space-y-3">
              <ToolToggle
                checked={cfg.enableTimer}
                onChange={(v) => update('enableTimer', v)}
                label={copy.enableTimerLabel}
              />

              {cfg.enableTimer && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <ToolField label={copy.calendarPresetLabel} className="sm:col-span-2">
                    <ToolSelect
                      value={
                        CALENDAR_PRESETS.some((p) => p.value === cfg.onCalendar)
                          ? cfg.onCalendar
                          : ''
                      }
                      onChange={(e) => {
                        if (e.target.value) update('onCalendar', e.target.value)
                      }}
                    >
                      <option value="">Custom OnCalendar</option>
                      {CALENDAR_PRESETS.map((p) => (
                        <option key={p.value} value={p.value}>
                          {p.label} ({p.value})
                        </option>
                      ))}
                    </ToolSelect>
                  </ToolField>

                  <ToolField label={copy.onCalendarLabel}>
                    <ToolInput
                      value={cfg.onCalendar}
                      onChange={(e) => update('onCalendar', e.target.value)}
                    />
                  </ToolField>
                  <ToolField label={copy.randomDelayLabel}>
                    <ToolInput
                      value={cfg.randomizedDelaySec}
                      onChange={(e) => update('randomizedDelaySec', e.target.value)}
                    />
                  </ToolField>

                  <div className="sm:col-span-2">
                    <ToolToggle
                      checked={cfg.persistent}
                      onChange={(v) => update('persistent', v)}
                      label={copy.persistentLabel}
                    />
                  </div>
                </div>
              )}
            </div>
          </ToolPanel>
        </div>

        <div className="space-y-4">
          <ToolPanel title={copy.auditTitle}>
            {audit.warnings.length === 0 ? (
              <div className="flex items-center gap-2 text-xs text-[var(--pt-success)]">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{copy.auditPassed}</span>
              </div>
            ) : (
              <ul className="space-y-1.5 text-xs text-[var(--pt-ink)]">
                {audit.warnings.map((w, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
                    <span>{w}</span>
                  </li>
                ))}
              </ul>
            )}
          </ToolPanel>

          <ToolPanel
            title={`${copy.serviceOutTitle} (${unitSlug}.service)`}
            actions={
              <div className="flex items-center gap-2">
                <ToolBadge tone={audit.score >= 80 ? 'success' : 'neutral'}>
                  <ShieldCheck className="h-3 w-3" />
                  {audit.score}/100
                </ToolBadge>
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => downloadText(`${unitSlug}.service`, serviceText)}
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{copy.downloadBtn}</span>
                </ToolButton>
              </div>
            }
          >
            <CodeOutput value={serviceText} />
          </ToolPanel>

          {cfg.enableTimer && (
            <ToolPanel
              title={`${copy.timerOutTitle} (${unitSlug}.timer)`}
              actions={
                <ToolButton
                  variant="ghost"
                  size="sm"
                  onClick={() => downloadText(`${unitSlug}.timer`, timerText)}
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{copy.downloadBtn}</span>
                </ToolButton>
              }
            >
              <CodeOutput value={timerText} />
            </ToolPanel>
          )}

          <ToolPanel
            title={copy.deployTitle}
            eyebrow={copy.deployEyebrow}
            actions={
              <ToolBadge tone="neutral">
                <TerminalSquare className="h-3 w-3" />
                bash
              </ToolBadge>
            }
          >
            <CodeOutput value={deployCommands} />
          </ToolPanel>
        </div>
      </div>
    </div>
  )
}
