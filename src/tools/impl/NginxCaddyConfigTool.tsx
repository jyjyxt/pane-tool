import { Download, Plus, Server, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  CodeOutput,
  CopyButton,
  ToolBadge,
  ToolButton,
  ToolField,
  ToolInput,
  ToolPanel,
  ToolSelect,
  ToolToggle,
  cn,
} from '#/components/ui/Primitives'
import { useLocalizedCopy } from '#/i18n/I18nProvider'
import type { LocaleId } from '#/i18n/types'

type SiteMode = 'proxy' | 'spa' | 'lb' | 'redirect'
type OutputTarget = 'both' | 'nginx' | 'caddy'

interface ExtraRoute {
  id: string
  path: string
  upstream: string
  stripPrefix: boolean
}

interface ConfigState {
  mode: SiteMode
  domain: string
  wwwAlias: boolean
  upstream: string
  lbServers: string
  staticRoot: string
  redirectTarget: string
  httpsEnabled: boolean
  http3: boolean
  hsts: boolean
  websocket: boolean
  compression: boolean
  securityHeaders: boolean
  corsAll: boolean
  rateLimitRps: number
  maxBodyMb: number
  sslCertPath: string
  sslKeyPath: string
  extraRoutes: ExtraRoute[]
}

const PRESETS: Record<string, { label: string; patch: Partial<ConfigState> }> = {
  nodeApp: {
    label: 'Node / Next.js Proxy',
    patch: {
      mode: 'proxy',
      domain: 'app.example.com',
      upstream: 'http://127.0.0.1:3000',
      httpsEnabled: true,
      websocket: true,
      compression: true,
      securityHeaders: true,
      maxBodyMb: 25,
      rateLimitRps: 30,
      extraRoutes: [],
    },
  },
  spaApi: {
    label: 'Vite SPA + /api Proxy',
    patch: {
      mode: 'spa',
      domain: 'portal.example.com',
      staticRoot: '/var/www/portal/dist',
      httpsEnabled: true,
      compression: true,
      securityHeaders: true,
      extraRoutes: [
        { id: 'r-api', path: '/api/', upstream: 'http://127.0.0.1:8080', stripPrefix: false },
      ],
    },
  },
  loadBalancer: {
    label: 'Upstream Load Balancer',
    patch: {
      mode: 'lb',
      domain: 'api.example.com',
      lbServers: '10.0.1.11:8080\n10.0.1.12:8080\n10.0.1.13:8080',
      httpsEnabled: true,
      websocket: true,
      compression: true,
      rateLimitRps: 60,
      extraRoutes: [],
    },
  },
  redirect: {
    label: '301 Domain Redirect',
    patch: {
      mode: 'redirect',
      domain: 'old.example.com',
      redirectTarget: 'https://new.example.com',
      httpsEnabled: true,
      extraRoutes: [],
    },
  },
}

function generateNginxConfig(cfg: ConfigState): string {
  const cleanDomain = cfg.domain.trim() || 'example.com'
  const serverNames = cfg.wwwAlias ? `${cleanDomain} www.${cleanDomain}` : cleanDomain
  const upstreamName = cleanDomain.replace(/[^a-zA-Z0-9]/g, '_') + '_pool'
  const lines: string[] = []

  if (cfg.rateLimitRps > 0 && cfg.mode !== 'redirect') {
    lines.push(
      `# Place in http {} context:`,
      `# limit_req_zone $binary_remote_addr zone=${upstreamName}_rl:10m rate=${cfg.rateLimitRps}r/s;`,
      '',
    )
  }

  if (cfg.mode === 'lb') {
    const backends = cfg.lbServers
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean)
    lines.push(`upstream ${upstreamName} {`)
    lines.push(`    least_conn;`)
    for (const b of backends.length ? backends : ['127.0.0.1:8080']) {
      lines.push(`    server ${b.replace(/^https?:\/\//, '')} max_fails=3 fail_timeout=30s;`)
    }
    lines.push(`    keepalive 32;`)
    lines.push(`}`, '')
  }

  if (cfg.httpsEnabled) {
    lines.push(
      `server {`,
      `    listen 80;`,
      `    listen [::]:80;`,
      `    server_name ${serverNames};`,
      `    return 301 https://$host$request_uri;`,
      `}`,
      '',
    )
  }

  lines.push(`server {`)
  if (cfg.httpsEnabled) {
    lines.push(`    listen 443 ssl;`)
    lines.push(`    listen [::]:443 ssl;`)
    if (cfg.http3) {
      lines.push(`    listen 443 quic reuseport;`)
      lines.push(`    listen [::]:443 quic reuseport;`)
    }
    lines.push(`    http2 on;`)
  } else {
    lines.push(`    listen 80;`)
    lines.push(`    listen [::]:80;`)
  }
  lines.push(`    server_name ${serverNames};`)

  if (cfg.httpsEnabled) {
    lines.push(
      '',
      `    ssl_certificate     ${cfg.sslCertPath || `/etc/letsencrypt/live/${cleanDomain}/fullchain.pem`};`,
      `    ssl_certificate_key ${cfg.sslKeyPath || `/etc/letsencrypt/live/${cleanDomain}/privkey.pem`};`,
      `    ssl_protocols       TLSv1.2 TLSv1.3;`,
      `    ssl_session_cache   shared:SSL:10m;`,
      `    ssl_session_timeout 1d;`,
    )
    if (cfg.http3) {
      lines.push(`    add_header Alt-Svc 'h3=":443"; ma=86400' always;`)
    }
  }

  if (cfg.mode === 'redirect') {
    const target = (cfg.redirectTarget.trim() || 'https://example.org').replace(/\/$/, '')
    lines.push('', `    return 301 ${target}$request_uri;`, `}`)
    return lines.join('\n')
  }

  if (cfg.maxBodyMb > 0) {
    lines.push(`    client_max_body_size ${cfg.maxBodyMb}M;`)
  }

  if (cfg.securityHeaders) {
    lines.push(
      '',
      `    # Security Headers`,
      ...(cfg.httpsEnabled && cfg.hsts
        ? [`    add_header Strict-Transport-Security "max-age=63072000; includeSubDomains; preload" always;`]
        : []),
      `    add_header X-Content-Type-Options "nosniff" always;`,
      `    add_header X-Frame-Options "SAMEORIGIN" always;`,
      `    add_header Referrer-Policy "strict-origin-when-cross-origin" always;`,
    )
  }

  if (cfg.corsAll) {
    lines.push(
      `    add_header Access-Control-Allow-Origin "*" always;`,
      `    add_header Access-Control-Allow-Methods "GET, POST, PUT, PATCH, DELETE, OPTIONS" always;`,
      `    add_header Access-Control-Allow-Headers "Authorization, Content-Type" always;`,
    )
  }

  if (cfg.compression) {
    lines.push(
      '',
      `    gzip on;`,
      `    gzip_vary on;`,
      `    gzip_min_length 1024;`,
      `    gzip_types text/plain text/css application/json application/javascript text/xml application/xml image/svg+xml;`,
    )
  }

  for (const route of cfg.extraRoutes) {
    if (!route.path.trim() || !route.upstream.trim()) continue
    const target = route.stripPrefix
      ? `${route.upstream.trim().replace(/\/$/, '')}/`
      : route.upstream.trim().replace(/\/$/, '')
    lines.push(
      '',
      `    location ${route.path.trim()} {`,
      `        proxy_pass ${target};`,
      `        proxy_http_version 1.1;`,
      `        proxy_set_header Host $host;`,
      `        proxy_set_header X-Real-IP $remote_addr;`,
      `        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;`,
      `        proxy_set_header X-Forwarded-Proto $scheme;`,
      ...(cfg.websocket
        ? [
            `        proxy_set_header Upgrade $http_upgrade;`,
            `        proxy_set_header Connection "upgrade";`,
          ]
        : []),
      `    }`,
    )
  }

  if (cfg.mode === 'spa') {
    lines.push(
      '',
      `    root ${cfg.staticRoot.trim() || '/var/www/app/dist'};`,
      `    index index.html;`,
      '',
      `    location /assets/ {`,
      `        expires 1y;`,
      `        add_header Cache-Control "public, immutable";`,
      `    }`,
      '',
      `    location / {`,
      ...(cfg.rateLimitRps > 0 ? [`        limit_req zone=${upstreamName}_rl burst=20 nodelay;`] : []),
      `        try_files $uri $uri/ /index.html;`,
      `    }`,
    )
  } else {
    const proxyTarget =
      cfg.mode === 'lb'
        ? `http://${upstreamName}`
        : cfg.upstream.trim() || 'http://127.0.0.1:3000'
    lines.push(
      '',
      `    location / {`,
      ...(cfg.rateLimitRps > 0 ? [`        limit_req zone=${upstreamName}_rl burst=20 nodelay;`] : []),
      `        proxy_pass ${proxyTarget};`,
      `        proxy_http_version 1.1;`,
      `        proxy_set_header Host $host;`,
      `        proxy_set_header X-Real-IP $remote_addr;`,
      `        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;`,
      `        proxy_set_header X-Forwarded-Proto $scheme;`,
      ...(cfg.websocket
        ? [
            `        proxy_set_header Upgrade $http_upgrade;`,
            `        proxy_set_header Connection "upgrade";`,
            `        proxy_read_timeout 3600s;`,
          ]
        : []),
      `    }`,
    )
  }

  lines.push(`}`)
  return lines.join('\n')
}

function generateCaddyConfig(cfg: ConfigState): string {
  const cleanDomain = cfg.domain.trim() || 'example.com'
  const addr = cfg.httpsEnabled
    ? cfg.wwwAlias
      ? `${cleanDomain}, www.${cleanDomain}`
      : cleanDomain
    : cfg.wwwAlias
      ? `http://${cleanDomain}, http://www.${cleanDomain}`
      : `http://${cleanDomain}`

  const lines: string[] = [`${addr} {`]

  if (cfg.mode === 'redirect') {
    const target = (cfg.redirectTarget.trim() || 'https://example.org').replace(/\/$/, '')
    lines.push(`    redir ${target}{uri} permanent`, `}`)
    return lines.join('\n')
  }

  if (cfg.compression) {
    lines.push(`    encode zstd gzip`)
  }

  if (cfg.maxBodyMb > 0) {
    lines.push(`    request_body {`, `        max_size ${cfg.maxBodyMb}MB`, `    }`)
  }

  if (cfg.securityHeaders || cfg.corsAll) {
    lines.push(`    header {`)
    if (cfg.securityHeaders) {
      if (cfg.httpsEnabled && cfg.hsts) {
        lines.push(`        Strict-Transport-Security "max-age=63072000; includeSubDomains; preload"`)
      }
      lines.push(`        X-Content-Type-Options "nosniff"`)
      lines.push(`        X-Frame-Options "SAMEORIGIN"`)
      lines.push(`        Referrer-Policy "strict-origin-when-cross-origin"`)
      lines.push(`        -Server`)
    }
    if (cfg.corsAll) {
      lines.push(`        Access-Control-Allow-Origin "*"`)
      lines.push(`        Access-Control-Allow-Methods "GET, POST, PUT, PATCH, DELETE, OPTIONS"`)
    }
    lines.push(`    }`)
  }

  for (const route of cfg.extraRoutes) {
    if (!route.path.trim() || !route.upstream.trim()) continue
    const pathPattern = route.path.trim().endsWith('*')
      ? route.path.trim()
      : `${route.path.trim().replace(/\/$/, '')}/*`
    const upstreamAddr = route.upstream.trim().replace(/^https?:\/\//, '')
    if (route.stripPrefix) {
      lines.push(
        `    handle_path ${pathPattern} {`,
        `        reverse_proxy ${upstreamAddr}`,
        `    }`,
      )
    } else {
      lines.push(
        `    handle ${pathPattern} {`,
        `        reverse_proxy ${upstreamAddr}`,
        `    }`,
      )
    }
  }

  if (cfg.mode === 'spa') {
    lines.push(
      `    handle {`,
      `        root * ${cfg.staticRoot.trim() || '/var/www/app/dist'}`,
      `        try_files {path} /index.html`,
      `        file_server`,
      `    }`,
    )
  } else if (cfg.mode === 'lb') {
    const backends = cfg.lbServers
      .split(/\r?\n/)
      .map((s) => s.trim().replace(/^https?:\/\//, ''))
      .filter(Boolean)
    lines.push(
      `    reverse_proxy ${(backends.length ? backends : ['127.0.0.1:8080']).join(' ')} {`,
      `        lb_policy least_conn`,
      `        health_uri /health`,
      `    }`,
    )
  } else {
    const target = (cfg.upstream.trim() || '127.0.0.1:3000').replace(/^https?:\/\//, '')
    lines.push(`    reverse_proxy ${target}`)
  }

  lines.push(`}`)
  return lines.join('\n')
}

function downloadText(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

const COPY: Record<
  LocaleId,
  {
    presetsLabel: string
    configTitle: string
    modeLabel: string
    modeProxy: string
    modeSpa: string
    modeLb: string
    modeRedirect: string
    domainLabel: string
    wwwAlias: string
    upstreamLabel: string
    lbServersLabel: string
    staticRootLabel: string
    redirectTargetLabel: string
    togglesTitle: string
    httpsLabel: string
    http3Label: string
    hstsLabel: string
    wsLabel: string
    gzipLabel: string
    secHeadersLabel: string
    corsLabel: string
    maxBodyLabel: string
    rateLimitLabel: string
    routesTitle: string
    addRoute: string
    routePath: string
    routeUpstream: string
    stripPrefix: string
    viewBoth: string
    downloadNginx: string
    downloadCaddy: string
    caddyAutoTls: string
  }
> = {
  en: {
    presetsLabel: 'Quick Presets',
    configTitle: 'Server & Proxy Options',
    modeLabel: 'Deployment Mode',
    modeProxy: 'Reverse Proxy',
    modeSpa: 'Static SPA (React / Vue)',
    modeLb: 'Load Balancer Pool',
    modeRedirect: '301 Domain Redirect',
    domainLabel: 'Domain Name',
    wwwAlias: 'Include www. alias',
    upstreamLabel: 'Upstream Backend URL',
    lbServersLabel: 'Backend Nodes (one per line)',
    staticRootLabel: 'Static Build Directory',
    redirectTargetLabel: 'Redirect Target URL',
    togglesTitle: 'TLS, Performance & Security',
    httpsLabel: 'HTTPS / TLS + HTTP→HTTPS Redirect',
    http3Label: 'HTTP/3 (QUIC)',
    hstsLabel: 'HSTS Preload Header',
    wsLabel: 'WebSocket Upgrade',
    gzipLabel: 'Gzip / Zstd Compression',
    secHeadersLabel: 'Security Headers',
    corsLabel: 'Wildcard CORS (*)',
    maxBodyLabel: 'Max Upload Size (MB)',
    rateLimitLabel: 'Rate Limit (req/s, 0=off)',
    routesTitle: 'Extra Path Proxies',
    addRoute: 'Add Route',
    routePath: 'Path',
    routeUpstream: 'Upstream',
    stripPrefix: 'Strip prefix',
    viewBoth: 'Side-by-Side',
    downloadNginx: 'Download .conf',
    downloadCaddy: 'Download Caddyfile',
    caddyAutoTls: 'Caddy automatically provisions & renews Let’s Encrypt HTTPS certs.',
  },
  'zh-CN': {
    presetsLabel: '常用场景预设',
    configTitle: '站点与反向代理配置',
    modeLabel: '部署模式',
    modeProxy: '单后端反向代理',
    modeSpa: '前端 SPA 静态托管',
    modeLb: '多节点负载均衡',
    modeRedirect: '301 全站域名跳转',
    domainLabel: '主域名',
    wwwAlias: '同时绑定 www. 子域',
    upstreamLabel: '上游服务地址',
    lbServersLabel: '后端节点列表（每行一个）',
    staticRootLabel: '静态产物目录 (root)',
    redirectTargetLabel: '跳转目标 URL',
    togglesTitle: 'HTTPS、性能与安全选项',
    httpsLabel: '启用 HTTPS 并自动 301 跳转',
    http3Label: '启用 HTTP/3 (QUIC)',
    hstsLabel: '开启 HSTS 强制安全头',
    wsLabel: '支持 WebSocket 升级',
    gzipLabel: '开启 Gzip / Zstd 压缩',
    secHeadersLabel: '注入基础安全响应头',
    corsLabel: '允许跨域 CORS (*)',
    maxBodyLabel: '最大上传体积 (MB)',
    rateLimitLabel: '限流速率 (次/秒，0 关闭)',
    routesTitle: '附加子路径代理 (如 /api/)',
    addRoute: '添加路径',
    routePath: '匹配路径',
    routeUpstream: '目标上游',
    stripPrefix: '剥离前缀',
    viewBoth: '双栏对照',
    downloadNginx: '下载 .conf',
    downloadCaddy: '下载 Caddyfile',
    caddyAutoTls: 'Caddy 内置自动 HTTPS，无需手动配置证书路径即可自动申请并续签。',
  },
  ja: {
    presetsLabel: 'プリセット',
    configTitle: 'サーバー＆プロキシ設定',
    modeLabel: '構成モード',
    modeProxy: 'リバースプロキシ',
    modeSpa: '静的 SPA ホスティング',
    modeLb: 'ロードバランサー',
    modeRedirect: '301 ドメイン転送',
    domainLabel: 'ドメイン名',
    wwwAlias: 'www. エイリアスを含める',
    upstreamLabel: 'バックエンド URL',
    lbServersLabel: 'バックエンド一覧（1行1件）',
    staticRootLabel: '静的ファイルルート',
    redirectTargetLabel: 'リダイレクト先 URL',
    togglesTitle: 'TLS・パフォーマンス・セキュリティ',
    httpsLabel: 'HTTPS + HTTP→HTTPS リダイレクト',
    http3Label: 'HTTP/3 (QUIC)',
    hstsLabel: 'HSTS ヘッダー',
    wsLabel: 'WebSocket アップグレード',
    gzipLabel: 'Gzip / Zstd 圧縮',
    secHeadersLabel: 'セキュリティヘッダー',
    corsLabel: 'CORS 許可 (*)',
    maxBodyLabel: '最大アップロード (MB)',
    rateLimitLabel: 'レート制限 (req/s, 0=無効)',
    routesTitle: '追加パスプロキシ',
    addRoute: 'ルート追加',
    routePath: 'パス',
    routeUpstream: 'バックエンド',
    stripPrefix: 'プレフィックス除去',
    viewBoth: '並列表示',
    downloadNginx: '.conf 保存',
    downloadCaddy: 'Caddyfile 保存',
    caddyAutoTls: 'Caddy は Let’s Encrypt の証明書発行・更新を自動で処理します。',
  },
}

export function NginxCaddyConfigTool() {
  const copy = useLocalizedCopy(COPY)
  const [targetView, setTargetView] = useState<OutputTarget>('both')
  const [cfg, setCfg] = useState<ConfigState>({
    mode: 'proxy',
    domain: 'app.example.com',
    wwwAlias: false,
    upstream: 'http://127.0.0.1:3000',
    lbServers: '10.0.1.11:8080\n10.0.1.12:8080',
    staticRoot: '/var/www/app/dist',
    redirectTarget: 'https://new.example.com',
    httpsEnabled: true,
    http3: false,
    hsts: true,
    websocket: true,
    compression: true,
    securityHeaders: true,
    corsAll: false,
    rateLimitRps: 0,
    maxBodyMb: 20,
    sslCertPath: '',
    sslKeyPath: '',
    extraRoutes: [],
  })

  const update = <K extends keyof ConfigState>(key: K, val: ConfigState[K]) => {
    setCfg((prev) => ({ ...prev, [key]: val }))
  }

  const nginxOutput = useMemo(() => generateNginxConfig(cfg), [cfg])
  const caddyOutput = useMemo(() => generateCaddyConfig(cfg), [cfg])

  const addExtraRoute = () => {
    setCfg((prev) => ({
      ...prev,
      extraRoutes: [
        ...prev.extraRoutes,
        {
          id: `r-${Date.now()}`,
          path: '/api/',
          upstream: 'http://127.0.0.1:8080',
          stripPrefix: false,
        },
      ],
    }))
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="pt-label mr-1">{copy.presetsLabel}</span>
          {Object.entries(PRESETS).map(([key, preset]) => (
            <ToolButton
              key={key}
              variant="secondary"
              size="sm"
              onClick={() => setCfg((prev) => ({ ...prev, ...preset.patch }))}
            >
              {preset.label}
            </ToolButton>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          {(['both', 'nginx', 'caddy'] as const).map((v) => (
            <ToolButton
              key={v}
              size="sm"
              variant={targetView === v ? 'primary' : 'ghost'}
              onClick={() => setTargetView(v)}
            >
              {v === 'both' ? copy.viewBoth : v === 'nginx' ? 'Nginx' : 'Caddy'}
            </ToolButton>
          ))}
        </div>
      </div>

      <ToolPanel eyebrow="CONFIG BUILDER" title={copy.configTitle}>
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-6">
            <div className="grid gap-3 sm:grid-cols-2">
              <ToolField label={copy.modeLabel}>
                <ToolSelect
                  value={cfg.mode}
                  onChange={(e) => update('mode', e.target.value as SiteMode)}
                >
                  <option value="proxy">{copy.modeProxy}</option>
                  <option value="spa">{copy.modeSpa}</option>
                  <option value="lb">{copy.modeLb}</option>
                  <option value="redirect">{copy.modeRedirect}</option>
                </ToolSelect>
              </ToolField>

              <ToolField label={copy.domainLabel}>
                <ToolInput
                  value={cfg.domain}
                  onChange={(e) => update('domain', e.target.value)}
                  placeholder="app.example.com"
                />
              </ToolField>
            </div>

            <ToolToggle
              checked={cfg.wwwAlias}
              onChange={(v) => update('wwwAlias', v)}
              label={copy.wwwAlias}
            />

            {cfg.mode === 'proxy' && (
              <ToolField label={copy.upstreamLabel}>
                <ToolInput
                  value={cfg.upstream}
                  onChange={(e) => update('upstream', e.target.value)}
                  placeholder="http://127.0.0.1:3000"
                />
              </ToolField>
            )}

            {cfg.mode === 'spa' && (
              <ToolField label={copy.staticRootLabel}>
                <ToolInput
                  value={cfg.staticRoot}
                  onChange={(e) => update('staticRoot', e.target.value)}
                  placeholder="/var/www/app/dist"
                />
              </ToolField>
            )}

            {cfg.mode === 'lb' && (
              <ToolField label={copy.lbServersLabel}>
                <textarea
                  rows={3}
                  className="pt-textarea pt-mono px-3 py-2 text-xs"
                  value={cfg.lbServers}
                  onChange={(e) => update('lbServers', e.target.value)}
                />
              </ToolField>
            )}

            {cfg.mode === 'redirect' && (
              <ToolField label={copy.redirectTargetLabel}>
                <ToolInput
                  value={cfg.redirectTarget}
                  onChange={(e) => update('redirectTarget', e.target.value)}
                  placeholder="https://new.example.com"
                />
              </ToolField>
            )}

            {cfg.mode !== 'redirect' && (
              <div className="grid grid-cols-2 gap-3">
                <ToolField label={copy.maxBodyLabel}>
                  <ToolInput
                    type="number"
                    min={0}
                    max={4096}
                    value={cfg.maxBodyMb}
                    onChange={(e) => update('maxBodyMb', Math.max(0, Number(e.target.value) || 0))}
                  />
                </ToolField>
                <ToolField label={copy.rateLimitLabel}>
                  <ToolInput
                    type="number"
                    min={0}
                    max={10000}
                    value={cfg.rateLimitRps}
                    onChange={(e) => update('rateLimitRps', Math.max(0, Number(e.target.value) || 0))}
                  />
                </ToolField>
              </div>
            )}
          </div>

          <div className="space-y-3 lg:col-span-6">
            <div className="pt-label">{copy.togglesTitle}</div>
            <div className="grid gap-2.5 rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]/60 p-3 sm:grid-cols-2">
              <ToolToggle
                checked={cfg.httpsEnabled}
                onChange={(v) => update('httpsEnabled', v)}
                label={copy.httpsLabel}
              />
              <ToolToggle
                checked={cfg.http3}
                onChange={(v) => update('http3', v)}
                label={copy.http3Label}
              />
              <ToolToggle
                checked={cfg.hsts}
                onChange={(v) => update('hsts', v)}
                label={copy.hstsLabel}
              />
              <ToolToggle
                checked={cfg.websocket}
                onChange={(v) => update('websocket', v)}
                label={copy.wsLabel}
              />
              <ToolToggle
                checked={cfg.compression}
                onChange={(v) => update('compression', v)}
                label={copy.gzipLabel}
              />
              <ToolToggle
                checked={cfg.securityHeaders}
                onChange={(v) => update('securityHeaders', v)}
                label={copy.secHeadersLabel}
              />
              <ToolToggle
                checked={cfg.corsAll}
                onChange={(v) => update('corsAll', v)}
                label={copy.corsLabel}
              />
            </div>

            {cfg.mode !== 'redirect' && (
              <div className="space-y-2 rounded-xl border border-[var(--pt-border)] bg-[var(--pt-surface-alt)]/60 p-3">
                <div className="flex items-center justify-between">
                  <span className="pt-label">{copy.routesTitle}</span>
                  <ToolButton size="sm" variant="ghost" onClick={addExtraRoute}>
                    <Plus className="h-3.5 w-3.5" />
                    {copy.addRoute}
                  </ToolButton>
                </div>
                {cfg.extraRoutes.map((route) => (
                  <div key={route.id} className="grid grid-cols-12 items-center gap-2">
                    <ToolInput
                      className="col-span-4 py-1.5 text-xs"
                      value={route.path}
                      placeholder={copy.routePath}
                      onChange={(e) =>
                        update(
                          'extraRoutes',
                          cfg.extraRoutes.map((r) =>
                            r.id === route.id ? { ...r, path: e.target.value } : r,
                          ),
                        )
                      }
                    />
                    <ToolInput
                      className="col-span-5 py-1.5 text-xs"
                      value={route.upstream}
                      placeholder={copy.routeUpstream}
                      onChange={(e) =>
                        update(
                          'extraRoutes',
                          cfg.extraRoutes.map((r) =>
                            r.id === route.id ? { ...r, upstream: e.target.value } : r,
                          ),
                        )
                      }
                    />
                    <div className="col-span-2 flex justify-center">
                      <ToolToggle
                        checked={route.stripPrefix}
                        onChange={(v) =>
                          update(
                            'extraRoutes',
                            cfg.extraRoutes.map((r) =>
                              r.id === route.id ? { ...r, stripPrefix: v } : r,
                            ),
                          )
                        }
                        label=""
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        update(
                          'extraRoutes',
                          cfg.extraRoutes.filter((r) => r.id !== route.id),
                        )
                      }
                      className="col-span-1 flex cursor-pointer justify-center text-[var(--pt-ink-muted)] hover:text-[var(--pt-danger)]"
                      aria-label="Remove route"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </ToolPanel>

      <div className={cn('grid gap-4', targetView === 'both' ? 'lg:grid-cols-2' : 'grid-cols-1')}>
        {targetView !== 'caddy' && (
          <ToolPanel
            eyebrow="NGINX"
            title={`${(cfg.domain.trim() || 'example.com')}.conf`}
            actions={
              <div className="flex items-center gap-2">
                <ToolBadge tone="accent">
                  <Server className="h-3 w-3" />
                  Nginx
                </ToolBadge>
                <ToolButton
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    downloadText(`${cfg.domain.trim() || 'site'}.conf`, nginxOutput)
                  }
                >
                  <Download className="h-3.5 w-3.5" />
                  {copy.downloadNginx}
                </ToolButton>
                <CopyButton value={nginxOutput} />
              </div>
            }
          >
            <CodeOutput value={nginxOutput} copyable={false} className="max-h-[460px] overflow-auto" />
          </ToolPanel>
        )}

        {targetView !== 'nginx' && (
          <ToolPanel
            eyebrow="CADDY V2"
            title="Caddyfile"
            actions={
              <div className="flex items-center gap-2">
                <ToolBadge tone="success">Auto HTTPS</ToolBadge>
                <ToolButton
                  size="sm"
                  variant="ghost"
                  onClick={() => downloadText('Caddyfile', caddyOutput)}
                >
                  <Download className="h-3.5 w-3.5" />
                  {copy.downloadCaddy}
                </ToolButton>
                <CopyButton value={caddyOutput} />
              </div>
            }
          >
            <div className="space-y-2.5">
              {cfg.httpsEnabled && (
                <p className="text-[11px] text-[var(--pt-ink-muted)]">{copy.caddyAutoTls}</p>
              )}
              <CodeOutput
                value={caddyOutput}
                copyable={false}
                className="max-h-[460px] overflow-auto"
              />
            </div>
          </ToolPanel>
        )}
      </div>
    </div>
  )
}
