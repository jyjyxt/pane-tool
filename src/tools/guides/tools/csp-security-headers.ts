import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Visually build, import, and security-audit Content-Security-Policy (CSP) and companion HTTP security headers (HSTS, X-Frame-Options, Referrer-Policy, Permissions-Policy, COOP). Export deployment-ready snippets for Nginx, Caddy, Apache, Vercel, Netlify, and HTML meta tags.',
    specs: [
      {
        label: 'Visual CSP Editor',
        value: 'Configure 13 standard CSP directives with quick keyword tokens, custom origins, and Report-Only toggle',
      },
      {
        label: 'Live Policy Audit',
        value: 'Grades policies A+ to D and flags unsafe-inline, unsafe-eval, wildcards, and missing clickjacking/plugin guards',
      },
      {
        label: 'Import Existing Header',
        value: 'Paste any production Content-Security-Policy header to parse it into the builder and inspect risks',
      },
      {
        label: '7 Deployment Targets',
        value: 'Instant export for Nginx, Caddy, Apache .htaccess, Vercel vercel.json, Netlify _headers, Raw HTTP, and HTML <meta>',
      },
    ],
  },
  'zh-CN': {
    summary:
      '可视化构建、导入解析与风险审计 Content-Security-Policy (CSP) 及配套 HTTP 安全响应头（HSTS、X-Frame-Options、Referrer-Policy、Permissions-Policy、COOP）。一键导出 Nginx、Caddy、Apache、Vercel、Netlify 与 HTML meta 部署片段。',
    specs: [
      {
        label: '可视化指令编辑器',
        value: '覆盖 13 项常用 CSP 指令，支持快捷关键字芯片、自定义域名来源与 Report-Only 模式切换',
      },
      {
        label: '实时安全审计评分',
        value: '自动给出 A+ 至 D 评级，标记 unsafe-inline、unsafe-eval、通配符 * 与缺失的防点击劫持策略',
      },
      {
        label: '已有策略反解导入',
        value: '粘贴线上任意 Content-Security-Policy 响应头，一键解析回编辑器并检查安全隐患',
      },
      {
        label: '7 种平台配置导出',
        value: '同步生成 Nginx、Caddy、Apache、Vercel、Netlify、原始 HTTP 头及 HTML <meta> 标签',
      },
    ],
  },
  ja: {
    summary:
      'Content-Security-Policy (CSP) および HSTS・X-Frame-Options・Referrer-Policy・Permissions-Policy・COOP などのセキュリティヘッダを視覚的に設計・監査。Nginx / Caddy / Apache / Vercel / Netlify 向け設定を即座に出力します。',
    specs: [
      {
        label: 'CSP ビジュアル設定',
        value: '13 の主要ディレクティブをキーワードチップとドメイン追加で直感的に構成',
      },
      {
        label: 'セキュリティ監査',
        value: 'A+〜D のスコア評価に加え、unsafe-inline / unsafe-eval / ワイルドカード等のリスクを自動検出',
      },
      {
        label: '既存ヘッダ解析',
        value: '本番環境の CSP ヘッダ文字列を貼り付けてエディタへ読み込み・診断可能',
      },
      {
        label: '7 種の出力形式',
        value: 'Nginx・Caddy・Apache・Vercel・Netlify・Raw HTTP・HTML <meta> の設定スニペットを生成',
      },
    ],
  },
}

export default guide
