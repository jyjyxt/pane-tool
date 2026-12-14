import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Design and audit RFC 9111 HTTP Cache-Control headers and simulate browser CORS preflight checks locally — catching directive conflicts and wildcard-with-credentials bugs while exporting Nginx, Caddy, Express, and Cloudflare Workers snippets.',
    specs: [
      {
        label: 'Cache-Control Visual Builder & Parser',
        value: 'Configure public/private, max-age, s-maxage, stale-while-revalidate, stale-if-error, immutable, and no-store — or paste any existing header to parse and audit',
      },
      {
        label: 'Directive Conflict Linter',
        value: 'Automatically flags pitfalls like no-store combined with max-age, private paired with s-maxage, or immutable without long TTL',
      },
      {
        label: 'Fetch Spec CORS Preflight Simulator',
        value: 'Tests whether a cross-origin request triggers an OPTIONS preflight, explains why, and validates Origin, Method, Headers, and Credentials rules',
      },
      {
        label: 'Multi-Platform Server Snippets',
        value: 'Generates production-ready header snippets for Raw HTTP, Nginx, Caddy, Express/Node, and Cloudflare Workers with automatic Vary: Origin',
      },
    ],
  },
  'zh-CN': {
    summary:
      '一体化 HTTP Cache-Control 缓存策略构建诊断与 CORS 跨域预检模拟器：支持反解析现有缓存头、检测指令冲突、按 Fetch 规范推演浏览器是否触发 OPTIONS 预检，并一键导出 Nginx / Caddy / Express / Workers 配置代码。',
    specs: [
      {
        label: 'Cache-Control 可视化构建与反解析',
        value: '内置静态资源强缓存、HTML 协商缓存、CDN+SWR、私有 API 与 No-Store 预设，也可粘贴已有响应头反向解析',
      },
      {
        label: 'RFC 9111 缓存指令冲突审计',
        value: '自动预警 no-store 与 max-age 混用、private 与 s-maxage 冲突、immutable 缺少长 TTL 等常见误配',
      },
      {
        label: '浏览器 CORS 简单请求 / 预检推演',
        value: '模拟 Origin、Method、Content-Type、自定义请求头与 credentials: include，精准捕获 * 与 Credentials 冲突等跨域报错',
      },
      {
        label: '多平台生产配置一键生成',
        value: '即时输出 Raw HTTP、Nginx、Caddy、Express 与 Cloudflare Workers 响应头代码，自动补齐 Vary: Origin',
      },
    ],
  },
  ja: {
    summary:
      'RFC 9111 準拠の HTTP Cache-Control 設計・診断とブラウザ CORS プリフライトシミュレーターを統合。ディレクティブ競合やワイルドカード＋認証情報エラーを検出し、Nginx / Caddy / Express / Workers 設定を即生成します。',
    specs: [
      {
        label: 'Cache-Control ビルダー＆パーサー',
        value: '主要プリセット選択や既存ヘッダーの貼り付け解析に対応し、ブラウザ TTL・CDN TTL・SWR 時間を一覧表示',
      },
      {
        label: 'ディレクティブ競合チェッカー',
        value: 'no-store + max-age や private + s-maxage などの矛盾・ベストプラクティス違反を自動警告',
      },
      {
        label: 'Fetch 仕様準拠 CORS プリフライト診断',
        value: 'OPTIONS プリフライト発生要因と Origin / Method / Header / Credentials の許可判定をリアルタイム検証',
      },
      {
        label: 'マルチプラットフォーム設定出力',
        value: 'Raw HTTP・Nginx・Caddy・Express・Cloudflare Workers 向けのヘッダー設定を Vary: Origin 付きで出力',
      },
    ],
  },
}

export default guide
