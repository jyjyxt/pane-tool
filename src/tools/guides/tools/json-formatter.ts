import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary: "Prettifies, minifies, validates, and sorts JSON keys locally with syntax diagnostics, byte size, and nesting depth metrics.",
    specs: [
      {
        label: "Operations",
        value: "Format (2/4 spaces or tabs), Minify, Sort Keys",
      },
      {
        label: "Diagnostics",
        value: "Instant syntax validation with error location",
      },
      {
        label: "Metrics",
        value: "Byte size, key count & maximum nesting depth",
      },
      {
        label: "Privacy",
        value: "100% local — safe for API payloads and configs",
      },
    ],
  },
  'zh-CN': {
    summary: "本地美化、压缩、校验 JSON 并支持键名排序，实时展示字节体积、键数量与最大嵌套深度。",
    specs: [
      {
        label: "核心操作",
        value: "格式化（2/4 空格或 Tab）、压缩、键名排序",
      },
      {
        label: "语法诊断",
        value: "实时语法校验与具体报错定位",
      },
      {
        label: "结构指标",
        value: "字节体积、键总数与最大嵌套深度统计",
      },
      {
        label: "隐私安全",
        value: "100% 本地处理，适合调试接口返回与线上配置",
      },
    ],
  },
  ja: {
    summary: "JSONの整形・圧縮・構文検証・キー並び替えをローカル実行し、バイト数やネスト深度も表示します。",
    specs: [
      {
        label: "操作",
        value: "整形（2/4スペース・Tab）、圧縮、キー昇順ソート",
      },
      {
        label: "検証",
        value: "構文エラー箇所を即時診断",
      },
      {
        label: "統計",
        value: "バイト容量・キー数・最大ネスト深度",
      },
      {
        label: "プライバシー",
        value: "100% ローカル処理・APIレスポンスも安心",
      },
    ],
  },
}

export default guide
