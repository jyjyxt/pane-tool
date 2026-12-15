import type { LocalizedToolGuide } from '../types'

const guide: LocalizedToolGuide = {
  en: {
    summary:
      'Format, minify, and statically inspect GraphQL queries, mutations, fragments, and SDL schemas locally. Detects undeclared variables, unused fragments, and nesting depth, and generates HTTP POST JSON request bodies and cURL commands.',
    specs: [
      {
        label: 'Pretty Formatter & Single-Line Minifier',
        value: 'Formats Queries, Mutations, Subscriptions, Fragments, and SDL type definitions with 2/4-space indentation, comment toggle, and byte-savings metrics',
      },
      {
        label: 'Static Variable & Fragment Auditor',
        value: 'Flags undeclared $variables, unused variables, unreferenced fragments, and computes max selection nesting depth',
      },
      {
        label: 'HTTP POST Payload & cURL Generator',
        value: 'Combines minified GraphQL query, operationName, and Variables JSON into ready-to-run application/json payloads and cURL commands',
      },
      {
        label: '4 Ready-to-Explore Presets',
        value: 'Includes E-Commerce Query with Fragments, Checkout Mutation, SDL Schema, and Schema Introspection query',
      },
    ],
  },
  'zh-CN': {
    summary:
      '纯本地 GraphQL 格式化、单行压缩与静态审计工具：支持 Query、Mutation、Fragment 与 SDL Schema 美化与压缩，自动检测未声明变量与未使用片段，并一键合成标准 HTTP POST JSON 请求体与 cURL 调试命令。',
    specs: [
      {
        label: 'GraphQL 美化与单行压缩',
        value: '支持 Query / Mutation / Subscription / Fragment / SDL 类型定义，提供 2/4 空格缩进、注释保留开关与压缩节省比例',
      },
      {
        label: '变量与 Fragment 静态审计',
        value: '自动识别未声明却引用的 $变量、声明未使用的变量、未被引用的 Fragment 及查询最大嵌套深度',
      },
      {
        label: 'HTTP POST 请求体与 cURL 构建',
        value: '自动将压缩后的 query、operationName 与 Variables JSON 拼装成可直接发送的 POST Body 和 cURL 命令',
      },
      {
        label: '4 套典型场景预设',
        value: '内置带 Fragment 商品查询、下单 Mutation、SDL Schema 定义与 Schema 内省查询模板',
      },
    ],
  },
  ja: {
    summary:
      'GraphQL クエリ・ミューテーション・フラグメント・SDL スキーマをブラウザ内で整形・圧縮・静的チェック。未宣言変数や未使用フラグメントを検出し、Variables JSON 結合済みの HTTP POST ボディと cURL コマンドを生成します。',
    specs: [
      {
        label: '整形フォーマッタ＆1行ミニファイ',
        value: 'Query / Mutation / Fragment / SDL スキーマを 2/4 スペース整形・1行圧縮し、バイト削減率を表示',
      },
      {
        label: '変数＆フラグメント静的監査',
        value: '未宣言の $変数、未使用変数、未参照フラグメントおよび最大ネスト深度を自動チェック',
      },
      {
        label: 'HTTP POST ボディ＆cURL 生成',
        value: '圧縮済みクエリ・operationName・Variables JSON を統合したリクエストボディと cURL コマンドを即出力',
      },
      {
        label: '4 種の実践サンプル搭載',
        value: 'Fragment 付きクエリ、チェックアウト Mutation、SDL スキーマ、イントロスペクションをワンクリック読込',
      },
    ],
  },
}

export default guide
