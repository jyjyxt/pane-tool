import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Generate production-ready Nginx server blocks and Caddy v2 Caddyfile configurations side-by-side. Supports reverse proxy, static SPA routing, multi-node load balancing, 301 redirects, HTTPS/HTTP3/HSTS, WebSocket upgrades, Gzip/Zstd compression, rate limiting, security headers, and extra sub-path proxies.',
    specs: [
      {
        label: '4 Deployment Architectures',
        value: 'Reverse Proxy, Static SPA (try_files fallback), Multi-Backend Load Balancer, and 301 Domain Redirect',
      },
      {
        label: 'Dual Nginx & Caddy Output',
        value: 'Preview or export standard Nginx .conf and concise Caddy v2 Caddyfile (with Automatic HTTPS) side-by-side',
      },
      {
        label: 'Production Hardening',
        value: 'One-click toggles for TLS 1.2/1.3, HTTP/3 QUIC, HSTS preload, WebSocket headers, Gzip/Zstd, CORS, and rate limits',
      },
      {
        label: 'Extra Sub-Path Proxies',
        value: 'Add multiple /api/ or microservice locations with optional prefix stripping (handle_path / proxy_pass)',
      },
    ],
  },
  'zh-CN': {
    summary:
      '可视化生成生产级 Nginx server 配置与 Caddy v2 Caddyfile 的双栏工具。覆盖反向代理、前端 SPA 静态托管、多节点负载均衡与 301 域名跳转，一键配置 HTTPS/HTTP3/HSTS、WebSocket、Gzip/Zstd 压缩、限流、安全响应头与子路径代理，并支持直接下载配置文件。',
    specs: [
      {
        label: '四大常见部署架构',
        value: '内置单后端反向代理、React/Vue SPA 静态托管、多节点负载均衡池及 301 全站重定向预设',
      },
      {
        label: 'Nginx 与 Caddy 双栏对照',
        value: '同一套表单参数实时生成 Nginx .conf 与自带自动 HTTPS 的 Caddyfile，一键复制或下载',
      },
      {
        label: '生产级安全与性能开关',
        value: '支持 HTTP→HTTPS 强制跳转、HTTP/3 QUIC、HSTS、WebSocket 升级、Gzip/Zstd、CORS 与上传体积/限流控制',
      },
      {
        label: '灵活子路径代理',
        value: '可自由追加多个 /api/ 等子路径转发规则，并支持是否剥离路径前缀的精准语法生成',
      },
    ],
  },
  ja: {
    summary:
      '本番運用向けの Nginx server 設定と Caddy v2 Caddyfile を並列生成するコンフィグビルダー。リバースプロキシ・SPA 静的配信・ロードバランサー・301 転送に対応し、HTTPS / HTTP3 / HSTS / WebSocket / 圧縮 / レート制限 / 追加パスプロキシを直感的に構成できます。',
    specs: [
      {
        label: '4つの構成モード',
        value: 'リバースプロキシ、静的 SPA（try_files）、ロードバランサー、301 ドメイン転送のプリセットを搭載',
      },
      {
        label: 'Nginx & Caddy 並列出力',
        value: '同じ設定から Nginx .conf と自動 HTTPS 対応の Caddyfile を同時生成しそのままダウンロード可能',
      },
      {
        label: 'セキュリティ＆性能設定',
        value: 'TLS 1.2/1.3、HTTP/3 QUIC、HSTS、WebSocket、Gzip/Zstd、セキュリティヘッダー、レート制限をトグル制御',
      },
      {
        label: 'サブパス転送ルール',
        value: '/api/ などの複数バックエンド転送ルートを追加でき、プレフィックス除去の有無も切替可能',
      },
    ],
  },
}

export default guide
