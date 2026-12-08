import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Convert configuration files bidirectionally between TOML, JSON, and YAML directly in your browser. Handles TOML tables, nested dotted sections, arrays of tables ([[plugins]]), inline tables, multi-line arrays, comments, and numeric/boolean types with instant syntax validation.',
    specs: [
      {
        label: '3-Way Config Conversion',
        value: 'Convert freely between TOML, JSON, and YAML (Cargo.toml, pyproject.toml, wrangler.toml, fly.toml, docker/CI configs)',
      },
      {
        label: 'Rich TOML 1.0 Structures',
        value: 'Supports [sections], nested [a.b], [[array.of.tables]], inline { key = val } tables, multi-line arrays, and comments',
      },
      {
        label: 'Instant Swap & Validation',
        value: 'Real-time parser status, total key counter, line counts, and one-click input/output format swap',
      },
      {
        label: '100% Local Processing',
        value: 'Keep private API keys, environment configs, and deployment manifests strictly inside your browser',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯浏览器本地 TOML ↔ JSON / YAML 配置文件双向转换器。支持标准表段 [section]、嵌套路径、表数组 [[plugins]]、行内表、多行数组与注释解析，适用于 Cargo.toml、pyproject.toml、wrangler.toml、Hugo 等配置快速互转与语法校验。',
    specs: [
      {
        label: '三格式自由互转',
        value: '支持 TOML、JSON、YAML 任意两两互转，轻松处理 Rust / Python / Cloudflare Workers / CI 配置文件',
      },
      {
        label: '完整结构解析支持',
        value: '支持 [表段]、嵌套表、[[表数组]]、行内表 { k = v }、多行数组、数值进制与 # 注释剥离',
      },
      {
        label: '实时校验与一键互换',
        value: '实时展示解析状态、配置键总数与行数统计，支持一键将输出结果回填输入并互换格式方向',
      },
      {
        label: '本地解析零泄露',
        value: '所有解析与序列化均在浏览器本地执行，敏感配置文件无需上传任何服务器',
      },
    ],
  },
  ja: {
    summary:
      'TOML・JSON・YAML の設定ファイルをブラウザ内で双方向変換できるローカルコンバーター。[table] セクション・ネスト表・[[配列テーブル]]・インライン表・複数行配列・コメントを解析し、Cargo.toml や pyproject.toml の変換・構文検証を素早く行えます。',
    specs: [
      {
        label: '3形式の相互変換',
        value: 'TOML・JSON・YAML 間で自由に双方向変換でき、Rust / Python / インフラ設定の移植に便利',
      },
      {
        label: '豊富な TOML 構文対応',
        value: '[table]・ネストキー・[[array.of.tables]]・インラインテーブル・複数行配列・コメントに対応',
      },
      {
        label: 'リアルタイム検証＆入替',
        value: '構文エラー検知・キー総数カウントに加え、出力を入力へワンクリックで入れ替えて再変換可能',
      },
      {
        label: '完全ローカル実行',
        value: '機密を含む設定ファイルも外部サーバーへ送信せず安全にブラウザ内で変換します',
      },
    ],
  },
}

export default guide
