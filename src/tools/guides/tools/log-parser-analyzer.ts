import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Privacy-first browser log parser, field extractor, and aggregation explorer. Paste or load Nginx/Apache access logs, key=value logfmt, JSON Lines, Syslog, or custom named-group regex patterns to inspect severity distributions, Top IPs/status codes, filter records, and export CSV, JSON, or Markdown.',
    specs: [
      {
        label: 'Multi-Format Auto-Detection',
        value: 'Automatically recognizes Nginx/Apache Combined access logs, logfmt (k=v), JSONL, and Syslog, or lets you parse with custom (?<name>...) regex',
      },
      {
        label: 'Severity Breakdown & Top-N Facets',
        value: 'Visualizes Error/Warn/Info/Debug shares and clickable Top IPs/services and Top HTTP status codes for instant drill-down',
      },
      {
        label: '100% Local Production Log Privacy',
        value: 'All log files stay strictly inside browser memory — inspect sensitive production traces, IPs, and tokens with zero uploads',
      },
      {
        label: 'Structured CSV, JSON & Markdown Export',
        value: 'Filter rows by level or keyword and export clean structured tables as CSV, JSON, or copyable Markdown',
      },
    ],
  },
  'zh-CN': {
    summary:
      '隐私优先的纯本地日志解析、字段提取与聚合分析工作台：支持自动识别 Nginx/Apache 访问日志、Logfmt (key=value)、JSONL、Syslog 或自定义命名捕获组正则，实时生成日志级别分布条、高频 IP/服务与状态码 Top 排行，并可将筛选结果一键导出为 CSV、JSON 或 Markdown。',
    specs: [
      {
        label: '多格式自动识别与自定义正则',
        value: '一键自动识别 Nginx/Apache 组合日志、Logfmt、JSONL 与 Syslog，并支持 (?<字段名>...) 命名捕获组解析私有日志',
      },
      {
        label: '级别分布条与高频 Top 聚合下钻',
        value: '直观展示 Error/Warn/Info/Debug 占比及高频来源 IP/服务与状态码，点击任意聚合项即可一键过滤日志行',
      },
      {
        label: '生产日志零上传本地安全分析',
        value: '全部解析与筛选过程严格在浏览器内存中完成，排查含敏感 IP、路径或 Token 的线上日志无泄露风险',
      },
      {
        label: '结构化 CSV / JSON / Markdown 导出',
        value: '按级别与关键词筛选后，一键导出干净的结构化 CSV、JSON 或复制 Markdown 排查报告',
      },
    ],
  },
  ja: {
    summary:
      'ブラウザ完結のローカルログ解析・フィールド抽出＆集計エクスプローラー。Nginx/Apache アクセスログ、Logfmt (key=value)、JSON Lines、Syslog、カスタム名前付き正規表現を自動判定して構造化し、レベル分布・上位 IP／ステータス集計・絞り込み・CSV/JSON/Markdown 書き出しに対応します。',
    specs: [
      {
        label: 'マルチ形式自動判定＆カスタム正規表現',
        value: 'Nginx/Apache 結合ログ・Logfmt・JSONL・Syslog を自動認識し、独自ログも (?<name>...) 名前付きグループで抽出可能',
      },
      {
        label: 'レベル構成バー＆上位ファセット絞り込み',
        value: 'Error/Warn/Info/Debug の割合バーと上位送信元 IP／サービス・ステータスコードを表示し、クリックで即時フィルタ',
      },
      {
        label: '本番ログを外部送信しない完全ローカル処理',
        value: 'IP アドレスやトークンを含む機密ログもサーバーへ送信せずブラウザメモリ内だけで安全に調査可能',
      },
      {
        label: 'CSV / JSON / Markdown 構造化出力',
        value: 'フィルタ後の解析レコードを CSV・JSON ファイル保存または Markdown テーブルとしてワンクリックコピー',
      },
    ],
  },
}

export default guide
