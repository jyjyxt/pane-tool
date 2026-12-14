import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Inspect OpenAPI 3.x and Swagger 2.0 YAML/JSON specifications 100% locally: browse endpoints with $ref resolution, lint structural and security gaps, generate ready-to-run cURL / fetch() snippets, and export TypeScript schema interfaces.',
    specs: [
      {
        label: 'Interactive Endpoint & $ref Explorer',
        value: 'Parses YAML and JSON locally, filters routes by HTTP method or tag, resolves local $ref pointers, and synthesizes JSON request body examples',
      },
      {
        label: 'One-Click cURL & TypeScript fetch() Generator',
        value: 'Builds runnable cURL commands and typed fetch() snippets complete with path substitution, query params, auth headers, and JSON payloads',
      },
      {
        label: 'Built-In Spec Quality & Security Linter',
        value: 'Audits missing/duplicate operationIds, unresolved $ref pointers, missing error responses, missing servers, and undocumented security schemes',
      },
      {
        label: 'TypeScript Schema Interfaces Export',
        value: 'Converts components.schemas and Swagger definitions (including enums, allOf/oneOf, arrays, and nullable fields) into clean TypeScript types',
      },
    ],
  },
  'zh-CN': {
    summary:
      '100% 纯本地 OpenAPI 3.x / Swagger 2.0 规范剖析与审计工坊：支持 YAML / JSON 离线解析与 $ref 展开、按方法与关键词检索接口、自动生成 cURL / fetch 调用代码、规范质量 Linter 与 TypeScript 接口生成。',
    specs: [
      {
        label: '交互式接口浏览器与 $ref 自动展开',
        value: '离线解析 YAML/JSON，按 HTTP 方法与路径检索，自动展示参数、响应状态码并递归合成 Request Body 示例 JSON',
      },
      {
        label: '一键生成 cURL 与 TypeScript fetch()',
        value: '自动填充路径参数、Query 参数、Bearer 鉴权头与 JSON 请求体，复制即可在终端或前端联调',
      },
      {
        label: 'OpenAPI 完整性与安全 Linter 审计',
        value: '自动检查重复或缺失 operationId、失效 $ref 引用、缺少错误响应码、未声明安全方案等常见问题并给出健康分',
      },
      {
        label: 'TypeScript 数据模型批量生成',
        value: '将 components.schemas / definitions 一键转为标准 TypeScript interface 与联合类型（支持 enum、allOf、oneOf、nullable）',
      },
    ],
  },
  ja: {
    summary:
      'OpenAPI 3.x / Swagger 2.0（YAML・JSON）を完全ローカルで解析。エンドポイント検索、$ref 解決済みリクエスト例、cURL / fetch() スニペット生成、仕様 Linter、TypeScript 型定義出力を一画面で完結します。',
    specs: [
      {
        label: 'エンドポイント探索＆$ref 解決',
        value: 'HTTP メソッド・タグで絞り込み、パラメータやレスポンス構造、自動合成された JSON ボディ例を確認可能',
      },
      {
        label: 'cURL / TypeScript fetch() 即時生成',
        value: 'パス変数・クエリ・認証ヘッダー・JSON ペイロードを自動埋め込みした実行用スニペットを出力',
      },
      {
        label: 'OpenAPI 品質＆セキュリティ Linter',
        value: '重複 operationId、未解決 $ref、エラーレスポンス欠如、セキュリティ定義漏れを自動検出してスコア化',
      },
      {
        label: 'TypeScript インターフェース自動生成',
        value: 'components.schemas や definitions（enum・allOf・oneOf・nullable 対応）から即利用可能な TS 型を生成',
      },
    ],
  },
}

export default guide
