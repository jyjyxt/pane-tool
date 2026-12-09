import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Infer JSON Schema Draft 2020-12 or Draft-07 directly from any JSON payload and validate JSON documents locally with path-level diagnostics—supporting nested objects, array merging, string formats (email, uuid, uri, date-time, ipv4), and combinators.',
    specs: [
      {
        label: 'One-Click Schema Inference',
        value: 'Automatically infers types, nested properties, merged array item schemas, required keys, and additionalProperties',
      },
      {
        label: 'Smart String Format Detection',
        value: 'Optional automatic detection for email, UUID, ISO date-time, date, HTTP URI, and IPv4 formats',
      },
      {
        label: 'Local Validator with JSON Paths',
        value: 'Checks type, required, min/max bounds, regex patterns, enums, const, uniqueItems, allOf, anyOf, and oneOf',
      },
      {
        label: 'Draft 2020-12 & Draft-07 Ready',
        value: 'Switch schema dialect headers and copy clean formatted JSON Schema with zero external API calls',
      },
    ],
  },
  'zh-CN': {
    summary:
      '从任意样例 JSON 一键反推 JSON Schema（Draft 2020-12 / Draft-07），并支持使用可编辑的 Schema 实时本地校验 JSON 数据、精确高亮报错 JSONPath 路径与约束原因。',
    specs: [
      {
        label: '样例 JSON 一键反推 Schema',
        value: '自动推导嵌套对象、合并数组元素结构、区分 integer/number，并可按需切换 required 与 additionalProperties',
      },
      {
        label: '智能识别常用 Format',
        value: '自动识别 email、uuid、date-time、date、uri 与 ipv4 字符串格式约束',
      },
      {
        label: '路径级精准校验诊断',
        value: '支持 type、required、长度与数值边界、pattern 正则、enum、const、uniqueItems 及 allOf/anyOf/oneOf 组合校验',
      },
      {
        label: '纯浏览器本地执行',
        value: '接口报文与配置结构全程留在本地内存，适合内网 API 与敏感业务数据结构建模',
      },
    ],
  },
  ja: {
    summary:
      '任意の JSON サンプルから JSON Schema（Draft 2020-12 / Draft-07）を自動推論し、編集可能なスキーマに対してリアルタイムにローカル検証・エラーパス診断を行えるスタジオツールです。',
    specs: [
      {
        label: 'JSON からスキーマをワンクリック推論',
        value: 'ネスト構造や配列要素のマージ推論、required・additionalProperties 設定に対応',
      },
      {
        label: 'フォーマット自動検出',
        value: 'email・uuid・date-time・date・uri・ipv4 の文字列フォーマットを自動付与可能',
      },
      {
        label: '詳細なバリデーション診断',
        value: '型・必須項目・数値/文字長制限・正規表現・enum・allOf/anyOf/oneOf を検証し JSON パス単位で指摘',
      },
      {
        label: '完全オフライン動作',
        value: 'API ペイロードや設定 JSON を外部送信せずブラウザ内で安全に設計・検証できます',
      },
    ],
  },
}

export default guide
