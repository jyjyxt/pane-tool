import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Visual HTTP Set-Cookie header builder and RFC 6265bis security auditor. Configure HttpOnly, Secure, SameSite, Partitioned (CHIPS), Priority, and __Host-/__Secure- prefixes to export raw headers plus Express, Next.js, and Nginx snippets, or paste raw headers for automated A+ to F security grading.',
    specs: [
      {
        label: 'Visual Set-Cookie Directive Builder',
        value: 'Configures Name, Value, Path, Domain, Max-Age, HttpOnly, Secure, SameSite, Partitioned (CHIPS), and Priority with live 4096-byte size tracking',
      },
      {
        label: 'RFC 6265bis & Prefix Security Linter',
        value: 'Flags SameSite=None without Secure, __Host-/__Secure- prefix violations, missing HttpOnly/Secure flags, expired dates, and oversized payloads',
      },
      {
        label: 'Multi-Stack Code Snippets',
        value: 'Outputs copy-ready raw Set-Cookie headers alongside Express res.cookie(), Next.js cookies().set(), and Nginx add_header blocks',
      },
      {
        label: 'Batch Header Parser & A+–F Grading',
        value: 'Paste multiple raw Set-Cookie headers to parse every attribute and inspect per-cookie security scores locally',
      },
    ],
  },
  'zh-CN': {
    summary:
      '可视化 HTTP Set-Cookie 响应头构建器与 RFC 6265bis 安全审计器：支持配置 HttpOnly、Secure、SameSite、Partitioned (CHIPS)、Priority 与 __Host-/__Secure- 前缀规范，实时生成原生 Header 及 Express / Next.js / Nginx 代码，并支持粘贴原始响应头进行 A+ 至 F 级安全体检。',
    specs: [
      {
        label: '可视化 Set-Cookie 指令构建',
        value: '一站式配置名称、路径、Domain、Max-Age、HttpOnly、Secure、SameSite、CHIPS Partitioned 及字节上限监控 (4096 B)',
      },
      {
        label: 'RFC 6265bis 与安全前缀合规审计',
        value: '自动检测 SameSite=None 缺 Secure、__Host-/__Secure- 前缀违规、缺少 HttpOnly、已过期时间及超长体积风险',
      },
      {
        label: '多后端框架配置一键导出',
        value: '同步输出标准 HTTP Set-Cookie 头、Express res.cookie()、Next.js App Router 及 Nginx add_header 代码片段',
      },
      {
        label: '原始响应头批量解析与评级',
        value: '粘贴多行真实 Set-Cookie 响应头即可本地逐条解析属性并给出 A+ 到 F 的安全评分报告',
      },
    ],
  },
  ja: {
    summary:
      'ビジュアル HTTP Set-Cookie ビルダー＆RFC 6265bis セキュリティ監査ツール。HttpOnly・Secure・SameSite・Partitioned (CHIPS)・__Host-/__Secure- 規約を設定し、生ヘッダーや Express・Next.js・Nginx コードを出力できるほか、既存ヘッダーの A+〜F ランク診断にも対応します。',
    specs: [
      {
        label: 'ビジュアル Set-Cookie 属性ビルダー',
        value: 'Path・Domain・Max-Age・HttpOnly・Secure・SameSite・CHIPS Partitioned・Priority と 4096 バイト制限をリアルタイム管理',
      },
      {
        label: 'RFC 6265bis ＆ プレフィックス規約監査',
        value: 'SameSite=None の Secure 欠落、__Host-/__Secure- 違反、期限切れ日時、サイズ超過などの落とし穴を自動検出',
      },
      {
        label: '主要フレームワークコード自動生成',
        value: '標準 Set-Cookie ヘッダーに加え、Express・Next.js App Router・Nginx の実装コードを即コピー可能',
      },
      {
        label: '生ヘッダー一括解析＆セキュリティ採点',
        value: '複数の Set-Cookie 行を貼り付けて属性を分解し、Cookie ごとに A+〜F 評価と改善点をローカル表示',
      },
    ],
  },
}

export default guide
