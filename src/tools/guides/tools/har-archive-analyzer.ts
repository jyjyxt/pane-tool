import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Inspect browser DevTools HTTP Archive (.har) files completely offline. Visualize request waterfalls, filter by status, resource type, or slow latency, audit transfer size and missing compression, view per-domain breakdowns, and export requests to cURL or CSV.',
    specs: [
      {
        label: 'Interactive Waterfall & Filters',
        value: 'Filter requests by URL keyword, resource type (HTML/XHR/JS/CSS/Image/Font), HTTP 4xx/5xx errors, or >300ms latency',
      },
      {
        label: 'Performance & Transfer Audit',
        value: 'Automatically flags failed requests, high TTFB (>400ms), heavy >250 KB assets, and uncompressed text responses',
      },
      {
        label: 'Request Inspector & cURL',
        value: 'Click any entry to inspect Request/Response headers, POST body, 7-stage timing breakdown, and copy a ready-to-run cURL command',
      },
      {
        label: 'Domain Stats & CSV Export',
        value: 'Summarize request counts and byte share per host and download filtered HAR entries as a CSV report',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯本地浏览器 HAR 网络请求抓包分析器。拖入或粘贴 Chrome / Firefox DevTools 导出的 .har 文件，即可查看请求瀑布流、按资源类型/错误/慢请求筛选、域名流量占比与性能压缩体检，并一键生成单条 cURL 命令或导出 CSV 报告。',
    specs: [
      {
        label: '可视化瀑布流与多维筛选',
        value: '支持按关键词、资源类型（HTML/XHR/JS/CSS/图片/字体）、4xx/5xx 异常或 >300ms 慢请求快速过滤',
      },
      {
        label: '自动性能与压缩体检',
        value: '一键筛查失败请求、高 TTFB（>400ms）、大体积资源（>250 KB）及未开启 gzip/br 压缩的文本响应',
      },
      {
        label: '请求详情与 cURL 生成',
        value: '点击任意条目即可查看完整请求头/响应头、请求体、7 阶段耗时分解，并一键复制可执行 cURL 命令',
      },
      {
        label: '域名占比统计与 CSV 导出',
        value: '按 Host 聚合请求数与传输字节占比，并支持将筛选结果导出为 CSV 报表离线归档',
      },
    ],
  },
  ja: {
    summary:
      'DevTools から出力した HAR（.har）ファイルを完全ローカルで解析。ウォーターフォール表示、種別・エラー・低速リクエスト絞り込み、ドメイン別集計、パフォーマンス監査、cURL 生成、CSV エクスポートに対応します。',
    specs: [
      {
        label: 'ウォーターフォール＆フィルター',
        value: 'URL 検索、リソース種別、4xx/5xx エラー、300ms 超の低速リクエストで即座にフィルタリング',
      },
      {
        label: '自動パフォーマンス監査',
        value: 'エラー応答、高 TTFB（400ms 超）、250 KB 超の大容量アセット、未圧縮テキストを自動検出',
      },
      {
        label: '詳細インスペクタ＆cURL生成',
        value: '任意の行をクリックして送受信ヘッダー・POST本文・7段階タイミングを確認し cURL をワンクリックコピー',
      },
      {
        label: 'ドメイン集計＆CSV出力',
        value: 'ホストごとのリクエスト数と転送量比率を可視化し、絞り込み結果を CSV レポートとして保存可能',
      },
    ],
  },
}

export default guide
