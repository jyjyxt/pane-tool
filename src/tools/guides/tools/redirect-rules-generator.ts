import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Paste a bulk list of old-to-new URL mappings to audit duplicates, loops, and redirect chains locally, then generate ready-to-deploy redirect rules for Nginx, Apache .htaccess, Vercel, Netlify, Cloudflare Pages, and Caddy.',
    specs: [
      {
        label: 'Six Deployment Targets',
        value: 'Instantly switch output between Nginx, Apache .htaccess, vercel.json, Netlify _redirects, Cloudflare Pages, and Caddyfile',
      },
      {
        label: 'Wildcard, Status & Canonical Options',
        value: 'Supports per-line HTTP status (301/302/307/308/410), prefix wildcards (/* → :splat), query preservation, HTTPS, and www rules',
      },
      {
        label: 'Built-In Conflict & Loop Auditor',
        value: 'Automatically flags duplicate source paths, self-redirect loops, multi-hop redirect chains, and malformed rows before deployment',
      },
      {
        label: 'Flexible Bulk Paste & File Download',
        value: 'Accepts space-, tab-, or CSV-separated mappings from spreadsheets and exports named config files locally',
      },
    ],
  },
  'zh-CN': {
    summary:
      'URL 重定向规则批量生成器。粘贴旧路径与新路径两列对照表即可自动排查重复源、死循环与多跳重定向链，一键生成 Nginx、Apache .htaccess、Vercel、Netlify、Cloudflare Pages 与 Caddy 可直接部署的规则文件。',
    specs: [
      {
        label: '六大主流平台一键切换',
        value: '原生支持 Nginx、Apache .htaccess、vercel.json、Netlify _redirects、Cloudflare Pages 与 Caddyfile 格式导出',
      },
      {
        label: '通配符、状态码与规范化跳转',
        value: '支持单行自定义 301/302/307/308/410 状态码、/* 通配符映射、保留 Query 参数、强制 HTTPS 及 www 域名规范化',
      },
      {
        label: '上线前冲突与死循环审计',
        value: '自动检测重复源路径、自指死循环、多跳链式跳转与格式缺失行，降低站点改版 SEO 流量损失风险',
      },
      {
        label: '表格直粘与配置文件下载',
        value: '兼容 Excel/Sheets 复制的 Tab、CSV 或空格分隔文本，支持一键复制或直接下载对应文件名',
      },
    ],
  },
  ja: {
    summary:
      '旧URLと新URLの対応表を一括入力し、重複・自己ループ・リダイレクト連鎖を自動監査したうえで、Nginx・Apache .htaccess・Vercel・Netlify・Cloudflare Pages・Caddy 向けの設定ファイルを即座に生成します。',
    specs: [
      {
        label: '主要 6 プラットフォーム対応',
        value: 'Nginx、Apache .htaccess、vercel.json、Netlify / Cloudflare Pages の _redirects、Caddyfile をワンクリック切替',
      },
      {
        label: 'ワイルドカード＆正規化オプション',
        value: '行ごとの 301/302/307/308/410 指定、/* ワイルドカード、クエリ引継ぎ、HTTPS 強制、www 正規化に対応',
      },
      {
        label: '重複・ループ・連鎖の事前監査',
        value: '元パスの重複、自己リダイレクトループ、多段リダイレクト連鎖を自動検出してデプロイ前に警告',
      },
      {
        label: 'スプレッドシート貼り付け＆保存',
        value: 'タブ・CSV・スペース区切りをそのまま読み込み、各プラットフォーム用の設定ファイル名でローカル保存可能',
      },
    ],
  },
}

export default guide
