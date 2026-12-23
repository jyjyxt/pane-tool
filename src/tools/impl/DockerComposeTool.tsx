import * as yaml from 'js-yaml'
import { ArrowLeftRight } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolPanel,
  ToolTextarea,
  ToolToggle,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type ConvertDirection = 'run-to-compose' | 'compose-to-run'

const RUN_PRESETS: Array<{ id: string; label: string; cmd: string }> = [
  {
    id: 'postgres',
    label: 'PostgreSQL 16',
    cmd: `docker run -d \\
  --name app-postgres \\
  --restart unless-stopped \\
  -p 5432:5432 \\
  -e POSTGRES_USER=app \\
  -e POSTGRES_PASSWORD=supersecret \\
  -e POSTGRES_DB=production \\
  -v pgdata:/var/lib/postgresql/data \\
  --shm-size 256m \\
  postgres:16-alpine`,
  },
  {
    id: 'nginx',
    label: 'Nginx Proxy',
    cmd: `docker run -d \\
  --name web-gateway \\
  --restart always \\
  --network app-net \\
  -p 80:80 -p 443:443 \\
  -v ./nginx.conf:/etc/nginx/nginx.conf:ro \\
  -v ./certs:/etc/nginx/certs:ro \\
  --read-only \\
  nginx:1.27-alpine`,
  },
  {
    id: 'redis',
    label: 'Redis Cache',
    cmd: `docker run -d \\
  --name cache-redis \\
  -p 127.0.0.1:6379:6379 \\
  -v redis_data:/data \\
  --memory 512m --cpus 1.0 \\
  redis:7-alpine redis-server --appendonly yes --requirepass mypass`,
  },
]

const COMPOSE_PRESET = `services:
  api:
    image: node:22-alpine
    container_name: panetool-api
    restart: unless-stopped
    working_dir: /app
    ports:
      - "3000:3000"
    environment:
      NODE_ENV: production
      PORT: "3000"
    volumes:
      - ./dist:/app/dist:ro
    command: node dist/server.mjs
  redis:
    image: redis:7-alpine
    container_name: panetool-redis
    restart: unless-stopped
    ports:
      - "127.0.0.1:6379:6379"
    volumes:
      - redis_data:/data
volumes:
  redis_data: {}
`

const COPY: Record<
  LocaleId,
  {
    eyebrow: string
    title: string
    runToCompose: string
    composeToRun: string
    swap: string
    presets: string
    runInputLabel: string
    composeInputLabel: string
    composeOutputTitle: string
    runOutputTitle: string
    multilineRun: string
    includeVersion: string
    parseErrorRun: string
    parseErrorCompose: string
    warningsLabel: string
    sampleBtn: string
  }
> = {
  en: {
    eyebrow: 'Container Config Converter',
    title: 'Docker Run ↔ Docker Compose Converter',
    runToCompose: 'docker run → Compose',
    composeToRun: 'Compose → docker run',
    swap: 'Swap & Reverse',
    presets: 'Presets',
    runInputLabel: 'docker run Command',
    composeInputLabel: 'docker-compose.yml Content',
    composeOutputTitle: 'Generated docker-compose.yml',
    runOutputTitle: 'Generated docker run Command(s)',
    multilineRun: 'Multiline \\ formatting',
    includeVersion: 'Include legacy version header',
    parseErrorRun: 'Could not identify a container image in the docker run command.',
    parseErrorCompose: 'Invalid Docker Compose YAML or missing top-level "services" block.',
    warningsLabel: 'Unmapped / Passed Flags',
    sampleBtn: 'Sample',
  },
  'zh-CN': {
    eyebrow: '容器编排配置互转',
    title: 'Docker Run ↔ Docker Compose 双向转换器',
    runToCompose: 'docker run → Compose',
    composeToRun: 'Compose → docker run',
    swap: '结果互换并反向转换',
    presets: '常用容器模板',
    runInputLabel: 'docker run 命令行',
    composeInputLabel: 'docker-compose.yml 配置内容',
    composeOutputTitle: '生成的 docker-compose.yml',
    runOutputTitle: '生成的 docker run 命令',
    multilineRun: '多行反斜杠 \\ 换行美化',
    includeVersion: '附加旧版 version: "3.9" 字段',
    parseErrorRun: '未能在 docker run 命令中识别到镜像名称，请检查命令格式。',
    parseErrorCompose: 'Docker Compose YAML 格式有误，或缺少顶层 services 定义。',
    warningsLabel: '未映射的原始参数',
    sampleBtn: '示例',
  },
  ja: {
    eyebrow: 'コンテナ設定コンバーター',
    title: 'Docker Run ↔ Docker Compose 双方向変換',
    runToCompose: 'docker run → Compose',
    composeToRun: 'Compose → docker run',
    swap: '入出力を入れ替えて逆変換',
    presets: 'プリセット',
    runInputLabel: 'docker run コマンド',
    composeInputLabel: 'docker-compose.yml',
    composeOutputTitle: '生成された docker-compose.yml',
    runOutputTitle: '生成された docker run コマンド',
    multilineRun: '複数行 (\\) で整形出力',
    includeVersion: 'レガシー version ヘッダーを含める',
    parseErrorRun: 'docker run コマンドからイメージ名を特定できませんでした。',
    parseErrorCompose: 'Compose YAML が不正か、services セクションが見つかりません。',
    warningsLabel: '未対応オプション',
    sampleBtn: 'サンプル',
  },
}

const KNOWN_BOOLEAN_FLAGS = new Set([
  '-P',
  '--publish-all',
  '--init',
  '--oom-kill-disable',
  '--sig-proxy',
  '--no-healthcheck',
  '--disable-content-trust',
  '-q',
  '--quiet',
  '--replace',
  '--no-hosts',
  '--http-proxy',
])

function tokenizeCommandLines(raw: string): string[][] {
  const lines: string[][] = []
  let currentLine: string[] = []
  let cur = ''
  let quote: "'" | '"' | null = null
  let active = false

  const flushToken = () => {
    if (active) {
      currentLine.push(cur)
      cur = ''
      active = false
    }
  }

  const flushLine = () => {
    flushToken()
    if (currentLine.length > 0) {
      lines.push(currentLine)
      currentLine = []
    }
  }

  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i]
    if (quote) {
      if (ch === quote) {
        quote = null
      } else if (quote === '"' && ch === '\\' && i + 1 < raw.length) {
        const next = raw[i + 1]
        if (next === '\n') {
          i++
        } else if (next === '\r' && raw[i + 2] === '\n') {
          i += 2
        } else {
          cur += raw[++i]
        }
      } else {
        cur += ch
      }
      continue
    }

    if (ch === '\\' && i + 1 < raw.length) {
      if (raw[i + 1] === '\n') {
        flushToken()
        i++
        continue
      }
      if (raw[i + 1] === '\r' && raw[i + 2] === '\n') {
        flushToken()
        i += 2
        continue
      }
    }

    if (ch === '#' && !active) {
      while (i + 1 < raw.length && raw[i + 1] !== '\n') i++
      continue
    }

    if (ch === '\n' || ch === '\r') {
      flushLine()
      continue
    }

    if (/\s/.test(ch)) {
      flushToken()
      continue
    }

    active = true
    if (ch === "'" || ch === '"') {
      quote = ch
      continue
    }
    if (ch === '\\' && i + 1 < raw.length) {
      cur += raw[++i]
      continue
    }
    cur += ch
  }
  flushLine()
  return lines
}

function isDockerRunStart(tokens: string[]): boolean {
  let i = 0
  if (tokens[i] === 'sudo') i++
  if (tokens[i] !== 'docker' && tokens[i] !== 'podman') return false
  i++
  if (tokens[i] === 'container') i++
  return tokens[i] === 'run'
}

function splitRunCommands(raw: string): string[][] {
  const lines = tokenizeCommandLines(raw)
  const commands: string[][] = []
  for (const line of lines) {
    if (commands.length === 0 || isDockerRunStart(line)) {
      commands.push([...line])
    } else {
      commands[commands.length - 1].push(...line)
    }
  }
  return commands
}

function deriveServiceName(image: string): string {
  const base = image.split('/').pop()?.split(':')[0]?.split('@')[0] ?? 'app'
  const sanitized = base.toLowerCase().replace(/[^a-z0-9_-]/g, '-')
  return sanitized || 'app'
}

function shellQuote(val: string): string {
  if (/^[a-zA-Z0-9_./:@=+-]+$/.test(val)) return val
  return `'${val.replace(/'/g, "'\\''")}'`
}

function parseSingleDockerRun(tokens: string[]):
  | {
      serviceName: string
      orderedService: Record<string, unknown>
      namedVolumes: Set<string>
      customNetworks: string[]
      warnings: string[]
    }
  | { error: string } {
  let i = 0
  if (tokens[i] === 'sudo') i++
  if (tokens[i] === 'docker' || tokens[i] === 'podman') i++
  if (tokens[i] === 'container') i++
  if (tokens[i] === 'run') i++

  const service: Record<string, unknown> = {}
  const ports: string[] = []
  const volumes: string[] = []
  const namedVolumes = new Set<string>()
  const environment: string[] = []
  const envFile: string[] = []
  const labels: string[] = []
  const extraHosts: string[] = []
  const capAdd: string[] = []
  const capDrop: string[] = []
  const devices: string[] = []
  const networks: string[] = []
  const warnings: string[] = []
  let containerName = ''
  let image = ''
  const cmdArgs: string[] = []

  const readFlagValue = (tok: string): [string, string | null] => {
    const eq = tok.indexOf('=')
    if (eq > 0) return [tok.slice(0, eq), tok.slice(eq + 1)]
    return [tok, null]
  }

  for (; i < tokens.length; i++) {
    const rawTok = tokens[i]
    if (!image && !rawTok.startsWith('-')) {
      image = rawTok
      continue
    }
    if (image) {
      cmdArgs.push(rawTok)
      continue
    }

    if (rawTok === '--') {
      if (i + 1 < tokens.length) image = tokens[++i]
      continue
    }

    const [flag, inlineVal] = readFlagValue(rawTok)
    const takeVal = () => (inlineVal !== null ? inlineVal : i + 1 < tokens.length ? tokens[++i] : '')

    // Handle combined short flags like -it, -dit
    if (/^-[dit]{2,}$/.test(flag)) {
      if (flag.includes('i')) service.stdin_open = true
      if (flag.includes('t')) service.tty = true
      continue
    }

    switch (flag) {
      case '-d':
      case '--detach':
      case '--rm':
        break
      case '-i':
      case '--interactive':
        service.stdin_open = true
        break
      case '-t':
      case '--tty':
        service.tty = true
        break
      case '--name':
        containerName = takeVal()
        service.container_name = containerName
        break
      case '-p':
      case '--publish':
        ports.push(takeVal())
        break
      case '-v':
      case '--volume': {
        const vol = takeVal()
        volumes.push(vol)
        const src = vol.split(':')[0]
        if (src && !src.startsWith('.') && !src.startsWith('/') && !src.startsWith('~')) {
          namedVolumes.add(src)
        }
        break
      }
      case '--mount': {
        const m = takeVal()
        const parts = Object.fromEntries(
          m.split(',').map((kv) => {
            const [k, ...rest] = kv.split('=')
            return [k, rest.join('=')]
          }),
        )
        if (parts.source && parts.target) {
          const ro = parts.readonly !== undefined || parts.ro !== undefined ? ':ro' : ''
          volumes.push(`${parts.source}:${parts.target}${ro}`)
          if (parts.type === 'volume') namedVolumes.add(parts.source)
        }
        break
      }
      case '-e':
      case '--env':
        environment.push(takeVal())
        break
      case '--env-file':
        envFile.push(takeVal())
        break
      case '--restart':
        service.restart = takeVal()
        break
      case '--network':
      case '--net': {
        const net = takeVal()
        if (
          net === 'host' ||
          net === 'bridge' ||
          net === 'none' ||
          net.startsWith('container:') ||
          net.startsWith('service:')
        ) {
          service.network_mode = net
        } else if (net) {
          networks.push(net)
        }
        break
      }
      case '-w':
      case '--workdir':
        service.working_dir = takeVal()
        break
      case '-u':
      case '--user':
        service.user = takeVal()
        break
      case '--entrypoint':
        service.entrypoint = takeVal()
        break
      case '-h':
      case '--hostname':
        service.hostname = takeVal()
        break
      case '-l':
      case '--label':
        labels.push(takeVal())
        break
      case '--add-host':
        extraHosts.push(takeVal())
        break
      case '--privileged':
        service.privileged = true
        break
      case '--read-only':
        service.read_only = true
        break
      case '--cap-add':
        capAdd.push(takeVal())
        break
      case '--cap-drop':
        capDrop.push(takeVal())
        break
      case '--device':
        devices.push(takeVal())
        break
      case '--shm-size':
        service.shm_size = takeVal()
        break
      case '--platform':
        service.platform = takeVal()
        break
      case '--pull':
        service.pull_policy = takeVal()
        break
      case '-m':
      case '--memory': {
        const mem = takeVal()
        service.deploy = {
          ...((service.deploy as Record<string, unknown>) || {}),
          resources: {
            ...(((service.deploy as Record<string, Record<string, unknown>>)?.resources as Record<
              string,
              unknown
            >) || {}),
            limits: {
              ...((((service.deploy as Record<string, Record<string, Record<string, unknown>>>)
                ?.resources?.limits as Record<string, unknown>) || {})),
              memory: mem,
            },
          },
        }
        break
      }
      case '--cpus': {
        const cpus = takeVal()
        service.deploy = {
          ...((service.deploy as Record<string, unknown>) || {}),
          resources: {
            ...(((service.deploy as Record<string, Record<string, unknown>>)?.resources as Record<
              string,
              unknown
            >) || {}),
            limits: {
              ...((((service.deploy as Record<string, Record<string, Record<string, unknown>>>)
                ?.resources?.limits as Record<string, unknown>) || {})),
              cpus,
            },
          },
        }
        break
      }
      default:
        if (
          inlineVal === null &&
          !KNOWN_BOOLEAN_FLAGS.has(flag) &&
          i + 2 < tokens.length &&
          !tokens[i + 1].startsWith('-')
        ) {
          warnings.push(`${rawTok} ${tokens[++i]}`)
        } else {
          warnings.push(rawTok)
        }
        break
    }
  }

  if (!image) return { error: 'NO_IMAGE' }

  const orderedService: Record<string, unknown> = { image }
  if (service.container_name) orderedService.container_name = service.container_name
  if (service.platform) orderedService.platform = service.platform
  if (service.pull_policy) orderedService.pull_policy = service.pull_policy
  if (service.restart) orderedService.restart = service.restart
  if (service.hostname) orderedService.hostname = service.hostname
  if (service.user) orderedService.user = service.user
  if (service.working_dir) orderedService.working_dir = service.working_dir
  if (service.entrypoint) orderedService.entrypoint = service.entrypoint
  if (ports.length > 0) orderedService.ports = ports
  if (environment.length > 0) orderedService.environment = environment
  if (envFile.length > 0) orderedService.env_file = envFile
  if (volumes.length > 0) orderedService.volumes = volumes
  if (service.network_mode) {
    orderedService.network_mode = service.network_mode
  } else if (networks.length > 0) {
    orderedService.networks = networks
  }
  if (labels.length > 0) orderedService.labels = labels
  if (extraHosts.length > 0) orderedService.extra_hosts = extraHosts
  if (devices.length > 0) orderedService.devices = devices
  if (capAdd.length > 0) orderedService.cap_add = capAdd
  if (capDrop.length > 0) orderedService.cap_drop = capDrop
  if (service.shm_size) orderedService.shm_size = service.shm_size
  if (service.privileged) orderedService.privileged = true
  if (service.read_only) orderedService.read_only = true
  if (service.stdin_open) orderedService.stdin_open = true
  if (service.tty) orderedService.tty = true
  if (service.deploy) orderedService.deploy = service.deploy
  if (cmdArgs.length > 0) {
    const needsExecForm = cmdArgs.some(
      (arg) => arg === '' || /[\s"'\\$|&;<>()*?[\]#`~!]/.test(arg),
    )
    orderedService.command = needsExecForm
      ? cmdArgs
      : cmdArgs.length === 1
        ? cmdArgs[0]
        : cmdArgs.join(' ')
  }

  const serviceName = containerName
    ? containerName.toLowerCase().replace(/[^a-z0-9_-]/g, '-')
    : deriveServiceName(image)

  return {
    serviceName: serviceName || 'app',
    orderedService,
    namedVolumes,
    customNetworks: service.network_mode ? [] : networks,
    warnings,
  }
}

function convertDockerRunToCompose(
  raw: string,
  includeVersion: boolean,
): { yamlText: string; warnings: string[] } | { error: string } {
  const commands = splitRunCommands(raw)
  if (commands.length === 0) return { error: 'NO_IMAGE' }

  const servicesMap: Record<string, Record<string, unknown>> = {}
  const allNamedVolumes = new Set<string>()
  const allCustomNetworks = new Set<string>()
  const allWarnings: string[] = []

  for (const tokens of commands) {
    const parsed = parseSingleDockerRun(tokens)
    if ('error' in parsed) return parsed

    let finalName = parsed.serviceName
    if (finalName in servicesMap) {
      let suffix = 2
      while (`${finalName}-${suffix}` in servicesMap) suffix++
      finalName = `${finalName}-${suffix}`
    }
    servicesMap[finalName] = parsed.orderedService
    for (const v of parsed.namedVolumes) allNamedVolumes.add(v)
    for (const n of parsed.customNetworks) allCustomNetworks.add(n)
    allWarnings.push(...parsed.warnings)
  }

  if (Object.keys(servicesMap).length === 0) return { error: 'NO_IMAGE' }

  const doc: Record<string, unknown> = {}
  if (includeVersion) doc.version = '3.9'
  doc.services = servicesMap
  if (allNamedVolumes.size > 0) {
    doc.volumes = Object.fromEntries(Array.from(allNamedVolumes).map((v) => [v, null]))
  }
  if (allCustomNetworks.size > 0) {
    doc.networks = Object.fromEntries(
      Array.from(allCustomNetworks).map((n) => [n, { external: true }]),
    )
  }

  const yamlText = yaml.dump(doc, { lineWidth: 120, noRefs: true })
  return { yamlText, warnings: allWarnings }
}

function convertComposeToDockerRun(
  rawYaml: string,
  multiline: boolean,
): { commands: string } | { error: string } {
  let doc: unknown
  try {
    doc = yaml.load(rawYaml)
  } catch (err) {
    return { error: err instanceof Error ? err.message : String(err) }
  }
  if (!doc || typeof doc !== 'object' || !('services' in doc)) {
    return { error: 'NO_SERVICES' }
  }
  const services = (doc as { services?: Record<string, Record<string, unknown>> }).services
  if (!services || typeof services !== 'object' || Object.keys(services).length === 0) {
    return { error: 'NO_SERVICES' }
  }

  const blocks: string[] = []
  for (const [svcName, svc] of Object.entries(services)) {
    if (!svc || typeof svc !== 'object') continue
    const parts: string[] = ['docker run -d']

    if (svc.container_name) parts.push(`--name ${shellQuote(String(svc.container_name))}`)
    else parts.push(`--name ${shellQuote(svcName)}`)

    if (svc.restart) parts.push(`--restart ${shellQuote(String(svc.restart))}`)
    if (svc.platform) parts.push(`--platform ${shellQuote(String(svc.platform))}`)
    if (svc.hostname) parts.push(`--hostname ${shellQuote(String(svc.hostname))}`)
    if (svc.user) parts.push(`-u ${shellQuote(String(svc.user))}`)
    if (svc.working_dir) parts.push(`-w ${shellQuote(String(svc.working_dir))}`)
    if (svc.shm_size) parts.push(`--shm-size ${shellQuote(String(svc.shm_size))}`)
    if (svc.privileged) parts.push('--privileged')
    if (svc.read_only) parts.push('--read-only')
    if (svc.stdin_open) parts.push('-i')
    if (svc.tty) parts.push('-t')

    if (Array.isArray(svc.ports)) {
      for (const p of svc.ports) parts.push(`-p ${shellQuote(String(p))}`)
    }
    if (Array.isArray(svc.volumes)) {
      for (const v of svc.volumes) parts.push(`-v ${shellQuote(String(v))}`)
    }
    if (Array.isArray(svc.environment)) {
      for (const e of svc.environment) parts.push(`-e ${shellQuote(String(e))}`)
    } else if (svc.environment && typeof svc.environment === 'object') {
      for (const [k, v] of Object.entries(svc.environment as Record<string, unknown>)) {
        parts.push(`-e ${shellQuote(v === null || v === undefined ? k : `${k}=${String(v)}`)}`)
      }
    }
    if (typeof svc.env_file === 'string') {
      parts.push(`--env-file ${shellQuote(svc.env_file)}`)
    } else if (Array.isArray(svc.env_file)) {
      for (const ef of svc.env_file) parts.push(`--env-file ${shellQuote(String(ef))}`)
    }
    if (svc.network_mode) {
      parts.push(`--network ${shellQuote(String(svc.network_mode))}`)
    }
    if (Array.isArray(svc.networks)) {
      for (const n of svc.networks) parts.push(`--network ${shellQuote(String(n))}`)
    } else if (svc.networks && typeof svc.networks === 'object') {
      for (const n of Object.keys(svc.networks as Record<string, unknown>)) {
        parts.push(`--network ${shellQuote(n)}`)
      }
    }
    if (Array.isArray(svc.labels)) {
      for (const l of svc.labels) parts.push(`-l ${shellQuote(String(l))}`)
    } else if (svc.labels && typeof svc.labels === 'object') {
      for (const [k, v] of Object.entries(svc.labels as Record<string, unknown>)) {
        parts.push(`-l ${shellQuote(`${k}=${String(v)}`)}`)
      }
    }
    if (Array.isArray(svc.extra_hosts)) {
      for (const h of svc.extra_hosts) parts.push(`--add-host ${shellQuote(String(h))}`)
    }
    if (Array.isArray(svc.cap_add)) {
      for (const c of svc.cap_add) parts.push(`--cap-add ${shellQuote(String(c))}`)
    }
    if (Array.isArray(svc.cap_drop)) {
      for (const c of svc.cap_drop) parts.push(`--cap-drop ${shellQuote(String(c))}`)
    }
    if (Array.isArray(svc.devices)) {
      for (const d of svc.devices) parts.push(`--device ${shellQuote(String(d))}`)
    }
    if (svc.entrypoint) {
      const ep = Array.isArray(svc.entrypoint) ? svc.entrypoint.join(' ') : String(svc.entrypoint)
      parts.push(`--entrypoint ${shellQuote(ep)}`)
    }

    const image = svc.image ? String(svc.image) : `${svcName}:latest`
    parts.push(image)

    if (svc.command) {
      if (Array.isArray(svc.command)) {
        parts.push(svc.command.map((c) => shellQuote(String(c))).join(' '))
      } else {
        parts.push(String(svc.command))
      }
    }

    const header = Object.keys(services).length > 1 ? `# Service: ${svcName}\n` : ''
    blocks.push(header + (multiline ? parts.join(' \\\n  ') : parts.join(' ')))
  }

  return { commands: blocks.join('\n\n') }
}

export function DockerComposeTool() {
  const copy = useLocalizedCopy(COPY)
  const [direction, setDirection] = useState<ConvertDirection>('run-to-compose')
  const [runInput, setRunInput] = useState('')
  const [composeInput, setComposeInput] = useState('')
  const [multilineRun, setMultilineRun] = useState(true)
  const [includeVersion, setIncludeVersion] = useState(false)

  const runResult = useMemo(
    () =>
      runInput.trim()
        ? convertDockerRunToCompose(runInput, includeVersion)
        : { empty: true as const },
    [runInput, includeVersion],
  )
  const composeResult = useMemo(
    () =>
      composeInput.trim()
        ? convertComposeToDockerRun(composeInput, multilineRun)
        : { empty: true as const },
    [composeInput, multilineRun],
  )

  const handleSwap = () => {
    if (direction === 'run-to-compose' && 'yamlText' in runResult) {
      setComposeInput(runResult.yamlText)
      setDirection('compose-to-run')
    } else if (direction === 'compose-to-run' && 'commands' in composeResult) {
      setRunInput(composeResult.commands)
      setDirection('run-to-compose')
    }
  }

  return (
    <div className="space-y-4">
      <ToolPanel
        eyebrow={copy.eyebrow}
        title={copy.title}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ToolButton
              size="sm"
              variant={direction === 'run-to-compose' ? 'primary' : 'secondary'}
              onClick={() => setDirection('run-to-compose')}
            >
              {copy.runToCompose}
            </ToolButton>
            <ToolButton
              size="sm"
              variant={direction === 'compose-to-run' ? 'primary' : 'secondary'}
              onClick={() => setDirection('compose-to-run')}
            >
              {copy.composeToRun}
            </ToolButton>
            <ToolButton size="sm" variant="ghost" onClick={handleSwap}>
              <ArrowLeftRight className="h-3.5 w-3.5" />
              {copy.swap}
            </ToolButton>
          </div>
        }
      >
        {direction === 'run-to-compose' ? (
          <div className="space-y-4">
            <ToolField label={copy.presets}>
              <div className="flex flex-wrap gap-1.5">
                {RUN_PRESETS.map((p) => (
                  <ToolButton
                    key={p.id}
                    size="sm"
                    variant="ghost"
                    onClick={() => setRunInput(p.cmd)}
                  >
                    {p.label}
                  </ToolButton>
                ))}
              </div>
            </ToolField>

            <ToolToggle
              checked={includeVersion}
              onChange={setIncludeVersion}
              label={copy.includeVersion}
            />

            <ToolField label={copy.runInputLabel}>
              <ToolTextarea
                rows={8}
                value={runInput}
                onChange={(e) => setRunInput(e.target.value)}
                placeholder={RUN_PRESETS[0].cmd}
                className="pt-mono text-xs"
                spellCheck={false}
              />
            </ToolField>
          </div>
        ) : (
          <div className="space-y-4">
            <ToolToggle
              checked={multilineRun}
              onChange={setMultilineRun}
              label={copy.multilineRun}
            />
            <ToolField
              label={copy.composeInputLabel}
              actions={
                <ToolButton
                  size="sm"
                  variant="ghost"
                  onClick={() => setComposeInput(COMPOSE_PRESET)}
                >
                  {copy.sampleBtn}
                </ToolButton>
              }
            >
              <ToolTextarea
                rows={12}
                value={composeInput}
                onChange={(e) => setComposeInput(e.target.value)}
                placeholder={COMPOSE_PRESET}
                className="pt-mono text-xs"
                spellCheck={false}
              />
            </ToolField>
          </div>
        )}
      </ToolPanel>

      <ToolPanel
        eyebrow={direction === 'run-to-compose' ? 'YAML' : 'CLI'}
        title={direction === 'run-to-compose' ? copy.composeOutputTitle : copy.runOutputTitle}
        actions={
          <CopyButton
            value={
              direction === 'run-to-compose'
                ? 'yamlText' in runResult
                  ? runResult.yamlText
                  : ''
                : 'commands' in composeResult
                  ? composeResult.commands
                  : ''
            }
          />
        }
      >
        {direction === 'run-to-compose' ? (
          'empty' in runResult ? (
            <CodeOutput value="" copyable={false} className="overflow-x-auto whitespace-pre" />
          ) : 'error' in runResult ? (
            <div className="rounded-xl border border-[var(--pt-danger)]/40 bg-[var(--pt-danger)]/10 p-3 text-xs text-[var(--pt-danger)]">
              {copy.parseErrorRun}
            </div>
          ) : (
            <div className="space-y-3">
              <CodeOutput
                value={runResult.yamlText}
                copyable={false}
                className="overflow-x-auto whitespace-pre"
              />
              {runResult.warnings.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="pt-label">{copy.warningsLabel}:</span>
                  {runResult.warnings.map((w, idx) => (
                    <ToolBadge key={`${w}-${idx}`} tone="neutral">
                      {w}
                    </ToolBadge>
                  ))}
                </div>
              )}
            </div>
          )
        ) : 'empty' in composeResult ? (
          <CodeOutput value="" copyable={false} className="overflow-x-auto whitespace-pre" />
        ) : 'error' in composeResult ? (
          <div className="rounded-xl border border-[var(--pt-danger)]/40 bg-[var(--pt-danger)]/10 p-3 text-xs text-[var(--pt-danger)]">
            {composeResult.error === 'NO_SERVICES' ? copy.parseErrorCompose : composeResult.error}
          </div>
        ) : (
          <CodeOutput
            value={composeResult.commands}
            copyable={false}
            className="overflow-x-auto whitespace-pre"
          />
        )}
      </ToolPanel>
    </div>
  )
}
