import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Paste any cURL command copied from browser DevTools or API docs and instantly convert it into idiomatic JavaScript fetch, Axios, Python requests, Go net/http, PHP cURL, or raw HTTP while inspecting headers, query parameters, and payloads.',
    specs: [
      {
        label: 'Target Languages',
        value: 'JavaScript fetch, Axios, Python requests, Go net/http, PHP cURL & Raw HTTP/1.1',
      },
      {
        label: 'Full cURL Parsing',
        value: 'Handles -X, -H, -d/--data-raw/--data-urlencode, --json, -F multipart, -u Basic Auth, -A, -b, -G, -L, -k',
      },
      {
        label: 'Shell Quoting',
        value: 'Supports multiline \\ continuations, single/double quotes, and ANSI-C $\'...\' escapes',
      },
      {
        label: 'Request Inspector',
        value: 'Breaks down HTTP method, parsed query params, headers, auth, and pretty-printed JSON body',
      },
    ],
  },
  'zh-CN': {
    summary:
      '粘贴从浏览器 DevTools 或接口文档复制的 cURL 命令，一键生成干净规范的 JavaScript fetch、Axios、Python requests、Go net/http、PHP cURL 与原始 HTTP 报文，并可视化拆解请求头、查询参数与请求体。',
    specs: [
      {
        label: '支持目标代码',
        value: 'JavaScript fetch、Axios、Python requests、Go net/http、PHP cURL 与 Raw HTTP',
      },
      {
        label: '完整参数解析',
        value: '支持 -X、-H、-d/--data-raw/--data-urlencode、--json、-F 表单上传、-u Basic 认证、-A/-b/-G/-L/-k',
      },
      {
        label: 'Shell 语法兼容',
        value: '正确处理多行反斜杠 \\ 续行、单双引号转义与 $\'...\' ANSI-C 字符串',
      },
      {
        label: '请求结构剖析',
        value: '自动拆解请求方法、URL 查询参数表、请求头与格式化 JSON 载荷，本地零上传',
      },
    ],
  },
  ja: {
    summary:
      'ブラウザの DevTools や API ドキュメントからコピーした cURL コマンドを、JS fetch・Axios・Python requests・Go net/http・PHP cURL・生 HTTP に即座に変換し、ヘッダーやクエリを可視化します。',
    specs: [
      {
        label: '出力言語',
        value: 'JavaScript fetch、Axios、Python requests、Go net/http、PHP cURL、Raw HTTP',
      },
      {
        label: '対応オプション',
        value: '-X, -H, -d/--data-raw/--data-urlencode, --json, -F, -u, -A, -b, -G, -L, -k',
      },
      {
        label: 'シェル構文対応',
        value: '複数行の \\ 継続、シングル・ダブルクォート、$\'...\' エスケープをローカル解析',
      },
      {
        label: 'リクエスト解析',
        value: 'メソッド・クエリパラメータ・ヘッダー・整形 JSON ボディを一覧表示',
      },
    ],
  },
}

export default guide
